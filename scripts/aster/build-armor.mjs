// Original AsterForge hard-surface reactor shell. No external models/textures.
import * as THREE from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {writeFileSync} from 'node:fs';
globalThis.FileReader=class {readAsArrayBuffer(blob){blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.()})}};
const meshGroup=new THREE.Group();meshGroup.name='AsterForge titanium reactor shell';
const makeGeometry=(positions)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();return g};
const base=new THREE.IcosahedronGeometry(1,1);
const p=base.attributes.position;
const top=[],bevel=[];
const tri=(out,a,b,c)=>out.push(...a.toArray(),...b.toArray(),...c.toArray());
for(let i=0;i<p.count;i+=3){
 const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);
 const center=a.clone().add(b).add(c).multiplyScalar(1/3);
 // Alternate open apertures preserve visibility of the illuminated core.
 if(i/3%5===0||center.z>.76)continue;
 const outer=[a,b,c].map(v=>v.clone().lerp(center,.11).normalize().multiplyScalar(1.115));
 const inner=[a,b,c].map(v=>v.clone().lerp(center,.19).normalize().multiplyScalar(1.15));
 tri(top,...inner);
 for(let j=0;j<3;j++){const k=(j+1)%3;tri(bevel,outer[j],outer[k],inner[k]);tri(bevel,outer[j],inner[k],inner[j])}
}
const titanium=new THREE.MeshStandardMaterial({name:'Dark titanium PBR',color:0x62766f,metalness:.96,roughness:.27,side:THREE.DoubleSide});
const border=new THREE.MeshStandardMaterial({name:'Machined edges PBR',color:0xa6b6b1,metalness:.94,roughness:.22,side:THREE.DoubleSide});
meshGroup.add(new THREE.Mesh(makeGeometry(top),titanium),new THREE.Mesh(makeGeometry(bevel),border));
const badge=new THREE.Mesh(new THREE.CylinderGeometry(.66,.72,.14,6),new THREE.MeshStandardMaterial({color:0x15251d,metalness:.86,roughness:.26}));
badge.rotateX(Math.PI/2);badge.position.z=.96;badge.name='Hexagonal insignia plate';meshGroup.add(badge);
const shape=new THREE.Shape();shape.moveTo(-.43,-.29);shape.lineTo(0,.45);shape.lineTo(.43,-.29);shape.lineTo(.21,-.29);shape.lineTo(0,.12);shape.lineTo(-.21,-.29);shape.closePath();
const emblem=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.045,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:1,steps:1}),new THREE.MeshStandardMaterial({color:0xa6b6b1,metalness:.85,roughness:.28}));
emblem.name='Original Aster insignia';emblem.position.z=1.044;meshGroup.add(emblem);
const cross=new THREE.Mesh(new THREE.BoxGeometry(.4,.055,.05),new THREE.MeshStandardMaterial({color:0x7f9b8e,metalness:.7,roughness:.25}));cross.position.set(0,-.10,1.1);meshGroup.add(cross);
const exporter=new GLTFExporter();
const binary=await exporter.parseAsync(meshGroup,{binary:true});
writeFileSync(new URL('../../public/aster/armor.glb',import.meta.url),Buffer.from(binary));
console.log('Generated original armor.glb:',binary.byteLength,'bytes');
