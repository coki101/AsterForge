import {parentPort,workerData} from 'node:worker_threads';
import {evaluate} from '../../isolate/runtime.mjs';
try{parentPort.postMessage({status:'passed',stdout:await evaluate(workerData),stderr:'',exitCode:0})}
catch(error){parentPort.postMessage({status:/interrupt|memory|allocation/i.test(String(error.message))?'limited':'failed',stdout:'',stderr:String(error.message).slice(0,1000),exitCode:1})}
