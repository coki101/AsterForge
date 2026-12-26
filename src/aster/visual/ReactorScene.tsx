import {useEffect,useMemo,useRef,useState} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {OrbitControls,useGLTF} from '@react-three/drei';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {qualitySettings,type CorePhase,type Quality} from './state';
const colors:Record<CorePhase,string>={unavailable:'#536b63',offline:'#536b63',idle:'#00b97f',queued:'#ffb84d',planning:'#63ffd0',running:'#00e5a0','multi-agent':'#79ffe0',completed:'#63ffd0',error:'#ff5252'};
type Props={phase:CorePhase;quality:Quality;motion:boolean;visible:boolean;onLost:()=>void};
function Environment(){
 const {gl,scene,invalidate}=useThree();
 useEffect(()=>{const room=new RoomEnvironment();const pmrem=new THREE.PMREMGenerator(gl);const target=pmrem.fromScene(room,0.04);scene.environment=target.texture;room.dispose();pmrem.dispose();invalidate();return()=>{scene.environment=null;target.dispose()}},[gl,scene,invalidate]);
 return null
}
function Clock({motion,visible,fps}:{motion:boolean;visible:boolean;fps:number}){
 const {invalidate,gl}=useThree();
 useEffect(()=>{if(!visible||!motion)return;const t=window.setInterval(invalidate,1000/fps);return()=>clearInterval(t)},[motion,visible,fps,invalidate]);
 useEffect(()=>{const canvas=gl.domElement;canvas.setAttribute('aria-label','Interactive ASTER CORE reactor');canvas.setAttribute('role','img')},[gl]);
 return null
}
function Ring({radius,tilt,phase,quality,motion,index}:{radius:number;tilt:[number,number,number];phase:CorePhase;quality:Quality;motion:boolean;index:number}){
 const group=useRef<THREE.Group>(null),parts=useRef<THREE.InstancedMesh>(null),bolts=useRef<THREE.InstancedMesh>(null);
 const q=qualitySettings[quality],count=q.blades,light=colors[phase];
 const dummy=useMemo(()=>new THREE.Object3D(),[]);
 useEffect(()=>{for(let i=0;i<count;i++){const a=i/count*Math.PI*2;dummy.position.set(Math.cos(a)*radius,Math.sin(a)*radius,0);dummy.rotation.set(0,0,a);dummy.scale.set(1,1,1);dummy.updateMatrix();parts.current?.setMatrixAt(i,dummy.matrix);dummy.position.set(Math.cos(a)*(radius+.12),Math.sin(a)*(radius+.12),.19);dummy.rotation.set(Math.PI/2,0,a);dummy.updateMatrix();bolts.current?.setMatrixAt(i,dummy.matrix)}if(parts.current)parts.current.instanceMatrix.needsUpdate=true;if(bolts.current)bolts.current.instanceMatrix.needsUpdate=true},[count,radius,dummy]);
 useFrame(({clock})=>{if(group.current&&motion){const speed=(phase==='offline'||phase==='unavailable')?.015:phase==='idle'?.09:phase==='queued'?.12:.35;group.current.rotation.z=clock.elapsedTime*speed*(index%2?-1:1)}});
 return <group rotation={tilt}><group ref={group}><mesh><torusGeometry args={[radius,.115,10,q.segments*2]}/><meshStandardMaterial color="#34403e" metalness={.95} roughness={.27}/></mesh><mesh position={[0,0,.1]}><torusGeometry args={[radius+.18,.038,8,q.segments*2]}/><meshStandardMaterial color="#a6b6b1" metalness={.9} roughness={.25}/></mesh><mesh position={[0,0,-.12]}><torusGeometry args={[radius-.13,.035,8,q.segments*2]}/><meshStandardMaterial color={light} emissive={light} emissiveIntensity={(phase==='offline'||phase==='unavailable')?0:.6} metalness={.4} roughness={.23}/></mesh><instancedMesh key={'plates'+count} ref={parts} args={[undefined,undefined,count]}><boxGeometry args={[.27,.32,.30]}/><meshStandardMaterial color="#596d68" metalness={.94} roughness={.34}/></instancedMesh><instancedMesh key={'bolts'+count} ref={bolts} args={[undefined,undefined,count]}><cylinderGeometry args={[.035,.035,.075,6]}/><meshStandardMaterial color="#c0cec8" metalness={.95} roughness={.3}/></instancedMesh>{[0,1,2,3].map(i=><mesh key={i} position={[Math.cos(i*Math.PI/2)*radius,Math.sin(i*Math.PI/2)*radius,.23]} rotation={[0,0,i*Math.PI/2]}><boxGeometry args={[.12,.32,.06]}/><meshStandardMaterial color={light} emissive={light} emissiveIntensity={(phase==='offline'||phase==='unavailable')?.03:1.6} roughness={.4}/></mesh>)}</group></group>
}
function Armor(){const {scene}=useGLTF('/aster/armor.glb',false,false);const copy=useMemo(()=>scene.clone(true),[scene]);return <primitive object={copy} dispose={null}/>}
function Reactor({phase,quality,motion}:{phase:CorePhase;quality:Quality;motion:boolean}){
 const q=qualitySettings[quality],core=useRef<THREE.Group>(null),points=useRef<THREE.Points>(null);
 const color=colors[phase],powered=phase!=='offline'&&phase!=='unavailable',busy=['planning','running','multi-agent'].includes(phase);
 const particles=useMemo(()=>{const data=new Float32Array(q.particles*3);for(let i=0;i<q.particles;i++){const angle=i*2.399963;const y=1-2*(i+.5)/q.particles;const r=Math.sqrt(1-y*y);const size=2.1+(i%7)*.09;data.set([Math.cos(angle)*r*size,y*size,Math.sin(angle)*r*size],i*3)}return data},[q.particles]);
 useFrame(({clock})=>{if(!motion)return;if(core.current){core.current.rotation.y=clock.elapsedTime*(powered?.12:.02);core.current.rotation.x=.12*Math.sin(clock.elapsedTime*.3)}if(points.current&&busy)points.current.rotation.y=clock.elapsedTime*.28});
 return <group rotation={[.17,-.35,-.12]}><group ref={core}>
  <mesh><sphereGeometry args={[.93,q.segments,q.segments/2]}/><meshStandardMaterial color={powered?'#074a35':'#15211e'} metalness={.72} roughness={.24} emissive={color} emissiveIntensity={powered?.24:0}/></mesh>
  <Armor/><mesh><icosahedronGeometry args={[.99,2]}/><meshStandardMaterial color="#9cac9f" metalness={.93} roughness={.28} wireframe transparent opacity={.38}/></mesh>
  <mesh><icosahedronGeometry args={[.82,1]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={powered?1.1:0} metalness={.2} roughness={.3} wireframe/></mesh>
  {[0,1,2].map(n=><mesh key={n} rotation={[n*Math.PI/3,n*.35,0]}><torusGeometry args={[1.01,.035,8,q.segments]}/><meshStandardMaterial color="#c1d6ce" metalness={.9} roughness={.2}/></mesh>)}
  <mesh><sphereGeometry args={[1.075,q.segments,q.segments/2]}/><meshPhysicalMaterial color={color} transparent opacity={powered?.12:.045} roughness={.12} metalness={.2} depthWrite={false}/></mesh>
 </group>
 <Ring radius={1.43} tilt={[.28,.2,.4]} index={0} phase={phase} motion={motion} quality={quality}/>
 <Ring radius={1.89} tilt={[1.06,.7,.25]} index={1} phase={phase} motion={motion} quality={quality}/>
 {quality!=='Low'&&<Ring radius={2.25} tilt={[-.66,.72,.7]} index={2} phase={phase} motion={motion} quality={quality}/>}
 <mesh rotation={[Math.PI/2,0,0]} position={[0,-2.14,0]}><ringGeometry args={[.95,2.25,q.segments*2]}/><meshBasicMaterial color="#173b32" side={THREE.DoubleSide} transparent opacity={.22}/></mesh>
 <group position={[0,-2.2,0]}><mesh><cylinderGeometry args={[.85,1.22,.16,q.segments]}/><meshStandardMaterial color="#33423d" metalness={.9} roughness={.38}/></mesh><mesh position={[0,.11,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[1.03,.026,8,q.segments]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={powered?.65:0}/></mesh></group>
 {busy&&<points ref={points}><bufferGeometry><bufferAttribute attach="attributes-position" args={[particles,3]}/></bufferGeometry><pointsMaterial color={color} size={.04} transparent opacity={.8} sizeAttenuation depthWrite={false}/></points>}
 </group>
}
function SceneEvents({onLost}:{onLost:()=>void}){const {gl}=useThree();const frames=useRef(0);const last=useRef(0);
 useFrame(()=>{frames.current++;const now=performance.now();if(now-last.current<250)return;last.current=now;const canvas=gl.domElement;canvas.dataset.frames=String(frames.current);canvas.dataset.drawCalls=String(gl.info.render.calls);canvas.dataset.triangles=String(gl.info.render.triangles);canvas.dataset.geometries=String(gl.info.memory.geometries);canvas.dataset.textures=String(gl.info.memory.textures)});
useEffect(()=>{const canvas=gl.domElement;const lost=(e:Event)=>{e.preventDefault();onLost()};canvas.addEventListener('webglcontextlost',lost);return()=>canvas.removeEventListener('webglcontextlost',lost)},[gl,onLost]);return null}
export default function ReactorScene({phase,quality,motion,visible,onLost}:Props){
 const [scale,setScale]=useState(1);
 const q=qualitySettings[quality];
 const animating=motion&&phase!=='offline'&&phase!=='unavailable';
 // Demand rendering, fixed frame budget; lower resolution after sustained slow rendering.
 return <Canvas frameloop="demand" dpr={Math.max(.5,Math.min(window.devicePixelRatio||1,q.dpr)*scale)} camera={{position:[3.3,1.9,6.6],fov:quality==="High"||quality==="Ultra"?43:38,near:.1,far:50}} gl={{antialias:quality==='High'||quality==='Ultra',alpha:true,powerPreference:quality==='Low'?'low-power':'default'}} performance={{min:.5,debounce:200}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.35}}>
 <Environment/><Clock motion={animating} visible={visible} fps={q.fps}/><SceneEvents onLost={onLost}/>
 <Adaptive active={visible&&animating} onScale={setScale} target={q.fps}/>
 <ambientLight intensity={.68}/><directionalLight position={[4,7,5]} intensity={3.1} color="#e2fff7"/><directionalLight position={[-5,1,-2]} intensity={2.15} color="#29bd9a"/><pointLight position={[0,0,2.7]} color={colors[phase]} intensity={(phase==='offline'||phase==='unavailable')?.2:3}/>
 <Reactor phase={phase} quality={quality} motion={visible&&animating}/><OrbitControls target={[0,-.25,0]} enableZoom={false} enablePan={false} enableDamping={false} minPolarAngle={.65} maxPolarAngle={2.1}/>
 </Canvas>
}
function Adaptive({active,onScale,target}:{active:boolean;onScale:(v:number)=>void;target:number}){
 const sample=useRef<number[]>([]),last=useRef(0),scale=useRef(1);
 useFrame(()=>{if(!active){last.current=0;sample.current=[];return}const now=performance.now();if(last.current)sample.current.push(now-last.current);last.current=now;if(sample.current.length<30)return;const avg=sample.current.reduce((a,b)=>a+b,0)/sample.current.length;sample.current=[];const budget=1000/target;if(avg>budget*1.6&&scale.current>.5){scale.current=Math.max(.5,scale.current-.15);onScale(scale.current)}else if(avg<budget*1.05&&scale.current<1){scale.current=Math.min(1,scale.current+.05);onScale(scale.current)}});return null
}
