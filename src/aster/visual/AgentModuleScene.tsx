import {useEffect,useMemo} from 'react';
import {Canvas,useThree} from '@react-three/fiber';
import {OrbitControls,useGLTF} from '@react-three/drei';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
function Model({slug,onLost}:{slug:string;onLost:()=>void}){
 const {scene}=useGLTF('/aster/modules/'+slug+'.glb',false,false);
 const clone=useMemo(()=>scene.clone(true),[scene]);
 const {gl,scene:world,invalidate}=useThree();
 useEffect(()=>{const room=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(gl),target=pmrem.fromScene(room,.05);world.environment=target.texture;room.dispose();pmrem.dispose();invalidate();return()=>{world.environment=null;target.dispose()}},[gl,world,invalidate]);
 useEffect(()=>{const canvas=gl.domElement;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive agent module');const stop=(e:Event)=>{e.preventDefault();onLost()};canvas.addEventListener('webglcontextlost',stop);return()=>canvas.removeEventListener('webglcontextlost',stop)},[gl,onLost]);
 // GLTF cache is shared, so the preview must not dispose cached materials or geometry.
 return <primitive object={clone} dispose={null}/>;
}
export default function AgentModuleScene({slug,dpr,onLost}:{slug:string;dpr:number;onLost:()=>void}){
 return <Canvas frameloop="demand" dpr={Math.min(window.devicePixelRatio||1,dpr)} camera={{position:[2.7,1.8,4.2],fov:36,near:.1,far:25}} gl={{alpha:true,antialias:false,powerPreference:'low-power'}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.2}}>
 <ambientLight intensity={.8}/><directionalLight position={[3,5,4]} intensity={3} color="#e2fff7"/><directionalLight position={[-3,2,-2]} intensity={1.6} color="#29bd9a"/><Model slug={slug} onLost={onLost}/><OrbitControls target={[0,.7,0]} enablePan={false} enableZoom={false} enableDamping={false}/>
 </Canvas>
}
