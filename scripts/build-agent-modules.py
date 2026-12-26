"""Original procedural hard-surface models and thumbnails. Blender 4.x.
Run from the repo root: blender -b -t 6 --python scripts/build-agent-modules.py
No external models, image assets, textures or references are used.
"""
import bpy, math, os, subprocess
from mathutils import Vector
from pathlib import Path
out=Path('public/aster/modules');out.mkdir(parents=True,exist_ok=True)
tmp=Path('/tmp/aster-module-renders');tmp.mkdir(exist_ok=True)
roles=['aster-core','developer','researcher','security','data-analyst','solana-analyst','designer','automation','test-engineer','documentation','custom']
def material(name,color,metal,rough,emission=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    if emission:p.inputs['Emission Color'].default_value=(*color,1);p.inputs['Emission Strength'].default_value=emission
    return m
def add(obj,mat):
    obj.data.materials.append(mat);return obj
def cube(loc,scale,mat,rot=(0,0,0),bevel=.035):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=o.modifiers.new('Machined edges','BEVEL');b.width=bevel;b.segments=2
    o.modifiers.new('Normals','WEIGHTED_NORMAL');return add(o,mat)
def cyl(loc,r,depth,mat,vertices=24,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth,location=loc,rotation=rot);o=bpy.context.object;b=o.modifiers.new('Edge break','BEVEL');b.width=.018;b.segments=2;o.modifiers.new('Normals','WEIGHTED_NORMAL');return add(o,mat)
def sphere(loc,r,mat):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=r,location=loc);return add(bpy.context.object,mat)
def torus(loc,r,minor,mat,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_segments=32,minor_segments=6,location=loc,rotation=rot,major_radius=r,minor_radius=minor);return add(bpy.context.object,mat)
def beam(a,b,w,mat):
    a=Vector(a);b=Vector(b);return cube((a+b)/2,(w,w,(b-a).length),mat,(b-a).to_track_quat('Z','Y').to_euler(),.012)
def light(loc,power,color,size):
    bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
for role in roles:
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials):
        if not m.users:bpy.data.materials.remove(m)
    dark=material('Carbon titanium',(0.026,.053,.045),.78,.30)
    titanium=material('Machined titanium',(.26,.35,.32),.92,.25)
    steel=material('Light alloy',(.46,.59,.53),.88,.21)
    green=material('Emerald signal',(.005,.62,.25),.25,.25,2.4)
    glass=material('Deep emerald glass',(.006,.12,.064),.56,.16)
    cube((0,0,.1),(1.6,1.3,.2),dark,bevel=.075);cube((0,0,.205),(1.42,1.13,.09),titanium,bevel=.05)
    for x in [-.6,.6]:
        for y in [-.45,.45]:cyl((x,y,.27),.068,.075,steel,12)
    for y in [-.54,.54]:cube((0,y,.19),(1.13,.028,.045),green,bevel=.008)
    if role=='aster-core':
        sphere((0,0,.83),.46,glass);torus((0,0,.83),.57,.055,titanium,(.65,.3,0));torus((0,0,.83),.65,.027,green,(1.2,-.4,0));torus((0,0,.83),.44,.026,steel,(.3,1.2,0));sphere((0,0,.83),.28,green)
    elif role=='developer':
        cube((0,.13,.78),(1.28,.19,.92),dark,(-.17,0,0));cube((0,.01,.79),(1.15,.04,.77),glass,(-.17,0,0))
        for a,b in [((-.16,-.05,1),(-.39,-.08,.81)),((-.39,-.08,.81),(-.16,-.11,.63)),((.16,-.05,1),(.39,-.08,.81)),((.39,-.08,.81),(.16,-.11,.63)),((-.05,-.08,.62),(.07,-.05,1.03))]:beam(a,b,.055,green)
        for i in range(7):
            for j in range(3):cube((-.5+i*.16,-.44+j*.13,.34),(.115,.095,.07),titanium,bevel=.013)
    elif role=='researcher':
        cyl((0,0,.52),.37,.51,titanium);cyl((0,0,.8),.29,.17,dark);torus((0,0,1.13),.44,.07,steel,(1.05,0,.2));cyl((0,0,1.13),.34,.08,glass,32,(1.05,0,.2));beam((.3,.14,.83),(.66,.27,.39),.11,titanium);sphere((0,0,1.13),.12,green)
    elif role=='security':
        cube((0,0,.78),(.88,.52,.76),titanium,bevel=.12);cube((0,-.285,.79),(.62,.06,.5),glass,bevel=.07);torus((0,0,1.16),.35,.105,titanium,(math.pi/2,0,0));beam((-.15,-.34,.78),(-.01,-.34,.63),.07,green);beam((-.01,-.34,.63),(.22,-.34,.96),.07,green)
    elif role=='data-analyst':
        for i,h in enumerate([.33,.61,1.02,.76]):
            x=-.51+i*.34;cube((x,0,.29+h/2),(.24,.5,h),titanium);cube((x,-.27,.29+h/2),(.14,.035,h*.8),green,bevel=.014)
    elif role=='solana-analyst':
        for i in range(3):
            z=.43+i*.31;cube((0,0,z),(1.18,.59,.18),glass,(0,0,-.25 if i%2 else .25));cube((0,-.03,z+.1),(1.14,.55,.043),green,(0,0,-.25 if i%2 else .25))
        for x in [-.57,.57]:cyl((x,0,.69),.065,.8,titanium)
    elif role=='designer':
        for i in range(3):torus((0,0,.87),.5,.038,titanium,(0,i*math.pi/3,i*.3))
        cube((0,0,.87),(.58,.58,.58),glass,(.48,.5,.5),.055);sphere((0,0,.87),.25,green)
    elif role=='automation':
        for x,z,r in [(-.29,.67,.34),(.37,1.02,.27)]:
            cyl((x,0,z),r,.19,titanium,20,(math.pi/2,0,0));cyl((x,-.12,z),r*.44,.08,green,16,(math.pi/2,0,0))
            for i in range(10):
                a=i*math.tau/10;cube((x+math.cos(a)*r,0,z+math.sin(a)*r),(.13,.21,.17),dark,(0,-a,0),.02)
        beam((-.29,.12,.67),(.37,.12,1.02),.12,steel)
    elif role=='test-engineer':
        cube((0,.05,.79),(.97,.25,1.0),titanium,bevel=.06);cube((0,-.1,.79),(.8,.055,.82),dark,bevel=.04);cube((0,-.15,1.28),(.42,.12,.13),steel)
        for i in range(3):
            z=1.03-i*.23;beam((-.31,-.15,z),(-.24,-.15,z-.065),.035,green);beam((-.24,-.15,z-.065),(-.13,-.15,z+.075),.035,green);cube((.11,-.15,z),(.39,.025,.04),steel,bevel=.006)
    elif role=='documentation':
        for i in range(4):cube((0,0,.39+i*.18),(.99,.74,.15),titanium if i%2 else dark);cube((-.21,-.385,.39+i*.18),(.4,.02,.055),green,bevel=.008)
        cube((0,0,1.16),(.87,.64,.18),steel,bevel=.035)
        for i in range(4):cube((0,-.2+i*.12,1.26),(.64,.038,.018),dark,bevel=.005)
    else:
        cube((0,0,.79),(.83,.78,.74),titanium,bevel=.09);cube((0,-.41,.84),(.63,.055,.39),dark,bevel=.055)
        for x in [-.16,.16]:sphere((x,-.46,.86),.083,green)
        cyl((0,0,1.28),.04,.26,steel);sphere((0,0,1.43),.075,green)
    # Merge once per material to preserve PBR values with only five draw calls.
    for obj in [o for o in bpy.context.scene.objects if o.type=='MESH']:
        bpy.context.view_layer.objects.active=obj
        for mod in list(obj.modifiers):
            try:bpy.ops.object.modifier_apply(modifier=mod.name)
            except RuntimeError:pass
    for m in [dark,titanium,steel,green,glass]:
        group=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.data.materials and o.data.materials[0]==m]
        if not group:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in group:o.select_set(True)
        bpy.context.view_layer.objects.active=group[0];bpy.ops.object.join();bpy.context.object.name=m.name
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(out/(role+'.glb')),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT')
    # Physically based thumbnails are offline renders of the actual GLB asset.
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False;scene.render.resolution_x=320;scene.render.resolution_y=320;scene.render.resolution_percentage=100
    scene.world.color=(.09,.12,.10);scene.render.film_transparent=True
    light((3,-4,5),550,(.85,1,.95),4);light((-3,-1,3),380,(.28,.86,.63),3);light((1,3,4),720,(.7,.9,1),3)
    bpy.ops.object.camera_add(location=(2.65,-4.75,2.65));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,.72))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.24;scene.camera=cam
    scene.render.image_settings.file_format='PNG';scene.render.filepath=str(tmp/(role+'.png'));bpy.ops.render.render(write_still=True)
    subprocess.run(['convert',str(tmp/(role+'.png')),'-quality','83',str(out/(role+'.webp'))],check=True)
    print('ASTER MODULE',role,flush=True)
