import {ollama} from './ollama.mjs';
import {setTimeout as delay} from 'node:timers/promises';
import {isAbsolute} from 'node:path';
// Explicitly opt in only after configuring an authorized private Agent Server.
// No HTTP-provided credentials, host, tools, working directory or model endpoint.
export function agentServerConfig(env=process.env){
  if(env.ASTER_ENGINE!=='openhands')return null;
  let url;try{url=new URL(env.ASTER_AGENT_SERVER_URL??'')}catch{throw Error('Configure a private loopback Agent Server URL')}
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!url.port)throw Error('Agent Server must use an authenticated loopback URL');
  if(!env.ASTER_AGENT_SERVER_KEY?.trim()||!env.ASTER_AGENT_SERVER_WORKSPACE||!isAbsolute(env.ASTER_AGENT_SERVER_WORKSPACE))throw Error('Agent Server needs an operator key and absolute dedicated workspace');
  return {host:url.origin,apiKey:env.ASTER_AGENT_SERVER_KEY,workingDir:env.ASTER_AGENT_SERVER_WORKSPACE};
}
export function engineFor(env=process.env,local=ollama()){
  const config=agentServerConfig(env);
  if(!config)return {...local,status:async()=>({...await local.status(),provider:'Ollama',agentServerConfigured:false})};
  return {
    async status(){
      const status=await local.status();let agentServerReady=false;
      try{const {ServerClient}=await import('@openhands/typescript-client/clients');const server=new ServerClient({host:config.host,apiKey:config.apiKey,timeout:2500});try{const ready=await server.getReady();agentServerReady=['ready','ok'].includes(String(ready.status).toLowerCase())}finally{server.close()}}catch{/* offline is an honest state */}
      return {...status,online:status.online&&agentServerReady,provider:'OpenHands Agent Server + Ollama',agentServerConfigured:true,agentServerReady};
    },
    async generate(model,messages,signal,onToken){
      const {Agent,Conversation,RemoteWorkspace}=await import('@openhands/typescript-client');
      // Deliberately text-only. Tool execution needs a separately provisioned per-user sandbox.
      const agent=new Agent({kind:'Agent',llm:{model:'openai/'+model,base_url:'http://127.0.0.1:11434/v1',api_key:'local',temperature:0.2,max_output_tokens:1024,max_input_tokens:16384},tools:[],agent_context:{skills:[],load_project_skills:false,system_message_suffix:messages.filter(m=>m.role==='system').map(m=>m.content).join('\n').slice(0,6000)}});
      const workspace=new RemoteWorkspace({host:config.host,apiKey:config.apiKey,workingDir:config.workingDir});
      const conversation=new Conversation(agent,workspace,{maxIterations:3,stuckDetection:true});
      let started=false;
      try{
        signal.throwIfAborted();await conversation.start({maxIterations:3,stuckDetection:true});started=true;
        await conversation.setConfirmationPolicy({kind:'AlwaysConfirm'});
        signal.throwIfAborted();await conversation.sendMessage(messages.filter(m=>m.role!=='system').map(m=>m.content).join('\n').slice(-16000));signal.throwIfAborted();await conversation.run();
        while(true){
          signal.throwIfAborted();
          const status=await conversation.state.getAgentStatus();
          if(status==='finished')break;
          if(['error','stuck','paused','waiting_for_confirmation','deleting'].includes(status))throw Error('OpenHands stopped: '+status);
          await delay(500,undefined,{signal});
        }
        const output=(await conversation.getAgentFinalResponse())?.trim();
        if(!output||output.length>48000)throw Error('OpenHands returned invalid output');
        signal.throwIfAborted();onToken(output);return output;
      }finally{
        if(started&&signal.aborted)await conversation.pause().catch(()=>{console.error('OpenHands pause not confirmed')});
        await conversation.close();
      }
    },
  };
}
