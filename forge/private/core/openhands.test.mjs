import test from 'node:test';
import assert from 'node:assert/strict';
import {agentServerConfig,engineFor} from './openhands.mjs';
test('Agent Server opt-in is operator-only and refuses public URLs or missing key',async()=>{
  assert.equal(agentServerConfig({}),null);
  assert.throws(()=>agentServerConfig({ASTER_ENGINE:'openhands',ASTER_AGENT_SERVER_URL:'https://example.org:443'}),/loopback/);
  assert.throws(()=>agentServerConfig({ASTER_ENGINE:'openhands',ASTER_AGENT_SERVER_URL:'http://127.0.0.1:18000'}),/operator key/);
  const local={status:async()=>({online:false,models:[]})};
  const status=await engineFor({},local).status();assert.equal(status.provider,'Ollama');assert.equal(status.online,false);
});
