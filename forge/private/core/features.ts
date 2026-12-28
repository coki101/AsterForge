import { ASTERFORGE_CONFIG } from "../../../src/asterforge/public-config.ts";
import { studioReady } from "./studio.ts";
const env = process.env;
const owners: Record<string,string> = {
  forge:"prometheus", workspaces:"build_studio", security:"sentinel",
  markets:"nexus", trading:"nexus", portfolio:"nexus",
  launchpad:"genesis", staking:"helios", rewards:"helios"
};
export function enabled(name:string){
  const key = owners[name] ?? name;
  return !!env.DATABASE_URL && (env.SESSION_SECRET?.length ?? 0)>=32 &&
    env["FEATURE_"+key.toUpperCase()]==="true" &&
    (key!=="build_studio" || studioReady());
}
export function features(){
  return Object.fromEntries([...ASTERFORGE_CONFIG.platform.agents,"build_studio"].map(k=>[k,enabled(k)]));
}
