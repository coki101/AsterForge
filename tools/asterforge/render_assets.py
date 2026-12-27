"""Generate AsterForge's original static industrial-design assets with Blender.
Run: blender -b -t 8 -P tools/asterforge/render_assets.py -- /tmp/asterforge-render
No external models, textures, fonts or services are used.
"""
import bpy
import math
import os
import sys
from mathutils import Vector
from math import sin, cos, pi

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/asterforge-render"
os.makedirs(OUT, exist_ok=True)

def mat(name, color, metal=0, rough=.35, glow=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    p.inputs["Emission Color"].default_value = (*color, 1)
    p.inputs["Emission Strength"].default_value = glow
    return m

def finish(obj, material, bevel=0, smooth=True):
    obj.data.materials.append(material)
    if bevel:
        b = obj.modifiers.new("Machined chamfer", "BEVEL")
        b.width = bevel
        b.segments = 3
        obj.modifiers.new("Weighted surface normals", "WEIGHTED_NORMAL")
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj

def box(pos, dims, material, bevel=.055, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = bpy.context.object
    o.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler = rot
    return finish(o,material,bevel,False)

def cyl(pos, radius, depth, material, vertices=64, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=pos, rotation=rot)
    return finish(bpy.context.object, material, min(.045,depth*.13),False)

def ring(pos, r, tube, material, rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=tube,major_segments=80,minor_segments=12,location=pos,rotation=rot)
    return finish(bpy.context.object,material)

def orb(pos, r, material, scale=(1,1,1), facets=False):
    if facets:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=r,location=pos)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=r,location=pos)
    o=bpy.context.object
    o.scale=scale
    return finish(o,material,0,not facets)

def line(a,b,r,material):
    a,b=Vector(a),Vector(b)
    d=b-a
    if d.length<1e-5:return
    o=cyl((a+b)/2,r,d.length,material,12)
    o.rotation_euler=d.to_track_quat("Z","Y").to_euler()
    return o

def layout():
    global metal, titanium, glass, light, blue, inset, white
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    metal=mat("Obsidian alloy",(.045,.054,.09),.82,.29)
    titanium=mat("Brushed titanium",(.35,.38,.48),.88,.24)
    inset=mat("Ceramic black",(.013,.019,.035),.25,.36)
    glass=mat("Violet optical crystal",(.12,.045,.37),.62,.16,.12)
    light=mat("Ion violet",(.33,.075,.94),.25,.24,3.8)
    blue=mat("Electric azure",(.025,.25,.95),.2,.22,3.3)
    white=mat("Silver emitter",(.48,.65,1),.28,.22,1.2)
    s=bpy.context.scene
    s.render.engine="CYCLES"
    s.cycles.samples=32
    s.cycles.adaptive_threshold=.09
    s.cycles.use_denoising=False
    s.render.film_transparent=True
    s.render.image_settings.file_format="PNG"
    s.render.image_settings.color_mode="RGBA"
    s.world.color=(.24,.24,.24)
    s.view_settings.view_transform="AgX"
    s.render.resolution_percentage=100
    def area(name,pos,color,power,size):
        bpy.ops.object.light_add(type="AREA",location=pos)
        o=bpy.context.object
        o.name=name
        o.data.energy=power
        o.data.color=color
        o.data.shape="DISK"
        o.data.size=size
        o.rotation_euler=(-Vector(pos)).to_track_quat("-Z","Y").to_euler()
    area("Large white softbox",(2,-5,7),(.78,.85,1),1250,5)
    area("Violet rim",(-5,1,4),(.45,.16,1),1650,4)
    area("Azure edge",(4,3,2),(.07,.38,1),1250,3)
    area("Front fill",(0,-5,1),(.48,.64,1),350,4)

def camera(scale=5.1, target=(0,0,.2), pos=(7,-10,7)):
    bpy.ops.object.camera_add(location=pos)
    c=bpy.context.object
    c.rotation_euler=(Vector(target)-c.location).to_track_quat("-Z","Y").to_euler()
    c.data.type="ORTHO"
    c.data.ortho_scale=scale
    bpy.context.scene.camera=c

def render(name,size,wide=False):
    s=bpy.context.scene
    s.render.resolution_x=size
    s.render.resolution_y=round(size*9/16) if wide else size
    s.render.filepath=os.path.join(OUT,name+".png")
    bpy.ops.render.render(write_still=True)

def pedestal():
    cyl((0,0,-1),1.45,.25,metal,12)
    cyl((0,0,-.83),1.34,.08,titanium,12)
    ring((0,0,-.77),1.09,.027,light)
    cyl((0,0,-.66),1.05,.12,inset,12)

def core(full=False):
    pedestal()
    orb((0,0,.35),.72,glass,facets=True)
    orb((0,0,.35),.46,light,facets=True)
    for i,angle in enumerate([0,pi/3,2*pi/3]):
        rot=(pi/2,angle,.17)
        ring((0,0,.35),1.12,.105,titanium,rot)
        ring((0,0,.35),1.02,.022,blue if i==1 else light,rot)
    for i in range(8):
        a=i*pi/4
        x,y=1.4*cos(a),1.4*sin(a)
        box((x,y,-.28),(.42,.3,.76),metal,.055,(0,0,a))
        box((x,y,.13),(.36,.21,.08),titanium,.025,(0,0,a))
        orb((x,y,.23),.065,blue if i%2 else light)
        line((x,y,-.1),(.72*cos(a),.72*sin(a),.35),.025,light)
    if full:
        for i in range(16):
            a=i*pi/8
            x,y=2.15*cos(a),2.15*sin(a)
            box((x,y,-.82),(.36,.26,.23),metal,.04,(0,0,a))
            box((x,y,-.67),(.29,.07,.045),blue if i%4==0 else light,.01,(0,0,a))
            line((1.5*cos(a),1.5*sin(a),-.81),(x,y,-.81),.024,titanium)
        ring((0,0,-.96),2.35,.055,titanium)
        ring((0,0,-.91),2.17,.019,blue)
        for i in range(6):
            a=i*pi/3
            x,y=2.1*cos(a),2.1*sin(a)
            z=.6 if i%2 else 1.0
            orb((x,y,z),.11,white)
            line((x,y,z),(1.05*cos(a),1.05*sin(a),.35),.018,blue)
        for i in range(12):
            a=i*pi/6
            box((.84*cos(a),.84*sin(a),-1.11),(.16,.33,.06),titanium,.015,(0,0,a))

def command():
    pedestal()
    for i in range(3):
        x=(i-1)*.86
        box((x,.25,.32),(.78,.15,1.15),titanium,.06)
        box((x,.145,.32),(.68,.045,1.04),glass,.035)
        for j in range(4):
            box((x-.19+j*.12,.113,.1+j*.12),(.065,.025,.32-j*.045),blue if j%2 else light,.009)
        box((x,.07,.68),(.48,.025,.028),white,.008)
    box((0,-.5,-.35),(2.6,.7,.27),metal,.08)
    for i in range(8):
        box((-.98+i*.28,-.48,-.19),(.17,.18,.04),glass,.022)
    ring((0,-.49,-.16),.26,.025,light)

def neural():
    pedestal()
    nodes=[]
    for j in range(3):
        z=-.05+j*.58
        n=6 if j!=2 else 4
        for i in range(n):
            a=2*pi*i/n+j*.38
            r=1.02 if j<2 else .65
            nodes.append((r*cos(a),r*sin(a),z))
    for i,p in enumerate(nodes):
        orb(p,.15,glass)
        ring(p,.167,.025,light if i%3 else blue,(pi/2,.2,0))
        for q in nodes[i+1:]:
            dist=(Vector(p)-Vector(q)).length
            if dist<1.04:line(p,q,.025,titanium if dist<.8 else blue)
    orb((0,0,.65),.37,light,facets=True)

def robot():
    pedestal()
    box((0,0,.28),(1.7,1.25,1.6),titanium,.26)
    box((0,-.6,.42),(1.49,.18,.86),metal,.18)
    box((0,-.705,.42),(1.3,.055,.65),glass,.13)
    for x in [-.36,.36]:
        box((x,-.74,.47),(.39,.045,.16),blue,.06)
        cyl((x*2.7,0,.35),.36,.18,metal,48,(0,pi/2,0))
        ring((x*2.7,0,.35),.26,.04,light,(0,pi/2,0))
    box((0,-.64,-.22),(.64,.13,.09),inset,.03)
    for i in range(7):box((-.24+i*.08,-.72,-.21),(.035,.02,.055),light,.005)
    line((0,0,1.08),(0,0,1.44),.045,titanium)
    orb((0,0,1.48),.12,blue)

def flows():
    pedestal()
    points=[(-1.07,.15,.25),(0,-.72,.5),(0,.72,.92),(1.1,0,.42)]
    for i,j in [(0,1),(0,2),(1,3),(2,3)]:
        line(points[i],points[j],.07,titanium)
        line(Vector(points[i])+Vector((0,0,.12)),Vector(points[j])+Vector((0,0,.12)),.022,blue)
    for i,p in enumerate(points):
        box(p,(.74,.74,.5),metal,.1,(0,0,pi/4))
        box((p[0],p[1],p[2]+.27),(.51,.51,.08),glass,.05,(0,0,pi/4))
        ring((p[0],p[1],p[2]+.32),.18,.025,light)
        orb((p[0],p[1],p[2]+.33),.09,white)

def infrastructure():
    pedestal()
    for x in [-.67,.67]:
        box((x,0,.4),(1.01,1.1,2.1),metal,.07)
        box((x,-.57,.4),(.92,.10,1.91),titanium,.04)
        for j in range(6):
            z=-.32+j*.29
            box((x,-.635,z),(.78,.13,.21),inset,.026)
            box((x+.17,-.715,z),(.27,.025,.028),blue if j%2 else light,.008)
            for k in range(4):box((x-.32+k*.08,-.713,z),(.038,.02,.055),titanium,.005)
        box((x,0,1.48),(.82,.86,.04),glass,.035)
    line((-.67,0,1.51),(.67,0,1.51),.045,light)

def library():
    pedestal()
    for j in range(4):
        x=-.82+j*.55
        box((x,0,.33),(.43,1.42,1.66),titanium,.055,(0,0,-.06))
        box((x,-.73,.33),(.34,.08,1.54),glass,.04)
        box((x,-.785,.89),(.23,.026,.29),blue if j%2 else light,.025)
        for k in range(3):box((x,-.787,.1+k*.11),(.2,.022,.021),white,.008)
    for z in [-.54,1.23]:box((0,0,z),(2.35,1.65,.10),metal,.04)
    ring((0,0,1.32),.59,.027,light)

def config():
    pedestal()
    rot=(pi/2,0,0)
    cyl((0,0,.35),1.10,.34,metal,64,rot)
    ring((0,-.19,.35),.90,.12,titanium,rot)
    ring((0,-.26,.35),.71,.032,light,rot)
    for i in range(12):
        a=i*pi/6
        box((1.13*cos(a),0,.35+1.13*sin(a)),(.36,.46,.38),titanium,.035,(0,-a,0))
    cyl((0,-.21,.35),.54,.18,glass,48,rot)
    ring((0,-.33,.35),.35,.04,blue,rot)
    orb((0,-.38,.35),.18,white,facets=True)

# Render hero and individual module icons from the same material/lighting system.
layout(); core(True); camera(8.7,(0,0,-.02),(7,-11,7)); render("aster-core", 3840, True)
if "--hero-only" in sys.argv:
    sys.exit(0)
for name,fn in [("home",core),("command-center",command),("neural-chat",neural),("agent-builder",robot),("ai-flows",flows),("infrastructure",infrastructure),("library",library),("configuration",config)]:
    layout(); fn(); camera(4.0,(0,0,.1),(5,-9,5)); render(name,640)
