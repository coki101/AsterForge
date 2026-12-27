import { writeFile } from "node:fs/promises";
const address=process.argv[2]??"";
const alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
if(address){
  if(!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address))throw new Error("Expected a Solana base58 public key.");
  let number=0n;for(const digit of address)number=number*58n+BigInt(alphabet.indexOf(digit));
  const leading=address.match(/^1*/)[0].length;
  const bytes=number===0n?0:Math.ceil(number.toString(16).length/2);
  if(leading+bytes!==32)throw new Error("Expected a 32-byte Solana public key.");
}
await writeFile(new URL("../src/asterforge/token-config.ts",import.meta.url),"export const tokenCA = "+JSON.stringify(address)+";\n");
console.log(address?"Public CA updated. Commit the configuration and rebuild.":"Public CA cleared.");
