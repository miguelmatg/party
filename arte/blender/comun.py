"""Piezas comunes del arte final (Blender como módulo).
Ejes: (x, y, z) de three.js -> (x, -z, y) de Blender. Un giro ry de three es giro Z en Blender.
Uso: limpiar(); ...modelar...; luces(); camara(); render('/tmp/arte/x.png', 960, 32)
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

_mats, _mallas = {}, {}

# ---------- conversión y color ----------
def P(x, y, z):
    """Posición de three.js a Blender."""
    return Vector((x, -z, y))

def lin(c):
    """'#rrggbb' (sRGB) a RGBA lineal."""
    if not isinstance(c, str):
        return tuple(c) if len(c) == 4 else (*c, 1.0)
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v) + (1.0,)

# ---------- escena ----------
def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear(); _mallas.clear()
    random.seed(7)

def material(nombre, color, rugosidad=.7, **extra):
    """Principled con variación de valor por objeto y ruido suave.
    extra: metalico, emision (color), fuerza, variacion (por objeto), ruido (manchas),
    escala (del ruido), relieve (bump), escala_relieve, brillo (barniz/coat), color2 (2º tono del ruido)."""
    clave = (nombre, str(color), rugosidad, str(sorted(extra.items())))
    if clave in _mats:
        return _mats[clave]
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links.new
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = rugosidad
    b.inputs['Metallic'].default_value = extra.get('metalico', 0)
    b.inputs['Coat Weight'].default_value = extra.get('brillo', 0)
    b.inputs['Coat Roughness'].default_value = .08
    var, rui, esc = extra.get('variacion', .07), extra.get('ruido', .07), extra.get('escala', 2.5)
    tc = N.new('ShaderNodeNewGeometry')
    oi = N.new('ShaderNodeObjectInfo')
    ns = N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = esc; ns.inputs['Detail'].default_value = 2
    L(tc.outputs['Position'], ns.inputs['Vector'])
    def rango(src, a, z, de=(0, 1)):
        r = N.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = de
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = a, z
        L(src, r.inputs['Value'])
        return r.outputs['Result']
    base = None
    if 'color2' in extra:
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'
        mx.inputs[6].default_value = lin(color); mx.inputs[7].default_value = lin(extra['color2'])
        L(rango(ns.outputs['Fac'], 0, 1, (.42, .58)), mx.inputs[0])
        base = mx.outputs[2]
    mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    L(rango(oi.outputs['Random'], 1 - var, 1 + var), mul.inputs[0])
    L(rango(ns.outputs['Fac'], 1 - rui, 1 + rui, (.3, .7)), mul.inputs[1])
    hs = N.new('ShaderNodeHueSaturation')
    if base:
        L(base, hs.inputs['Color'])
    else:
        hs.inputs['Color'].default_value = lin(color)
    L(mul.outputs[0], hs.inputs['Value'])
    L(hs.outputs['Color'], b.inputs['Base Color'])
    if 'emision' in extra:
        b.inputs['Emission Color'].default_value = lin(extra['emision'])
        b.inputs['Emission Strength'].default_value = extra.get('fuerza', 1)
    if extra.get('relieve'):
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = extra.get('escala_relieve', 9)
        L(tc.outputs['Position'], n2.inputs['Vector'])
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = extra['relieve']
        bp.inputs['Distance'].default_value = .08
        L(n2.outputs['Fac'], bp.inputs['Height'])
        L(bp.outputs['Normal'], b.inputs['Normal'])
    m.diffuse_color = lin(color)
    _mats[clave] = m
    return m

def luces(fuerza=1.0):
    """Sol cálido de tarde desde la izquierda y delante + cielo azul de relleno."""
    sc = bpy.context.scene
    def sol(nombre, desde, color, e, ang):
        l = bpy.data.lights.new(nombre, 'SUN'); l.energy = e * fuerza; l.color = lin(color)[:3]; l.angle = math.radians(ang)
        o = bpy.data.objects.new(nombre, l); sc.collection.objects.link(o)
        o.rotation_euler = Vector(desde).normalized().to_track_quat('Z', 'Y').to_euler()
        return o
    sol('sol', (-19, -17, 23), '#ffe0b0', 3.35, 3)        # principal
    sol('rebote', (20, -6, 9), '#ffd9b0', .35, 40)       # relleno cálido sin sombra dura
    w = bpy.data.worlds.new('cielo'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = lin('#a9d4ff'); bg.inputs['Strength'].default_value = .66 * fuerza

def camara():
    """La cámara del juego: three (3,49,56) mirando a (0,0,.3), fov vertical 20,5°."""
    sc = bpy.context.scene
    c = bpy.data.cameras.new('cam'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 24
    c.lens = 12 / math.tan(math.radians(20.5) / 2); c.clip_end = 600
    o = bpy.data.objects.new('cam', c); sc.collection.objects.link(o)
    o.location = P(3, 49, 56)
    o.rotation_euler = (P(0, 0, .3) - o.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = o
    return o

def render(ruta, ancho=960, muestras=32, borde=None):
    """borde = (x0, y0, x1, y1) en fracciones de imagen, origen arriba-izquierda; recorta.
    El ancho es el de la imagen completa (para recortes de cerca usar p. ej. 3840)."""
    sc = bpy.context.scene; r = sc.render
    sc.render.engine = 'CYCLES'; cy = sc.cycles
    cy.device = 'CPU'; cy.samples = muestras; cy.use_denoising = True
    cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03
    cy.max_bounces = 5; cy.diffuse_bounces = 2; cy.glossy_bounces = 2; cy.transparent_max_bounces = 8
    r.resolution_x = ancho; r.resolution_y = round(ancho * 9 / 16); r.resolution_percentage = 100
    r.use_border = r.use_crop_to_border = bool(borde)
    if borde:
        x0, y0, x1, y1 = borde
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    sc.view_settings.view_transform = 'Standard'
    r.image_settings.file_format = 'PNG'; r.filepath = ruta
    bpy.ops.render.render(write_still=True)

def a_imagen(x, y, z, ancho=1920):
    """Píxel (x,y) en pantalla de un punto three.js; útil para elegir recortes."""
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.view_layer.update()
    v = world_to_camera_view(bpy.context.scene, bpy.context.scene.camera, P(x, y, z))
    return (v.x * ancho, (1 - v.y) * ancho * 9 / 16)

# ---------- objetos ----------
def obj(nombre, malla=None, mat=None, padre=None, loc=(0, 0, 0), rot=(0, 0, 0), esc=(1, 1, 1)):
    """Crea y enlaza un objeto (loc/rot/esc en ejes de Blender, relativos al padre)."""
    o = bpy.data.objects.new(nombre, malla)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = rot
    o.scale = esc if hasattr(esc, '__len__') else (esc,) * 3
    if padre: o.parent = padre
    if mat and malla:
        if not malla.materials: malla.materials.append(mat)
        elif malla.materials[0] != mat:
            o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = mat
    return o

def grupo(nombre, x=0, y=0, z=0, ry=0, s=1, padre=None):
    """Vacío padre colocado en coordenadas de three.js."""
    return obj(nombre, None, padre=padre, loc=P(x, y, z), rot=(0, 0, ry), esc=s)

def de_bmesh(nombre, bm, suave=True, mat=None):
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me); bm.free()
    if suave:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(40))
    if mat: me.materials.append(mat)
    return me

def de_datos(nombre, verts, caras, mat=None, suave=True):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(verts, [], caras); me.update()
    if suave:
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40))
    if mat: me.materials.append(mat)
    return me

def m_caja(sx, sy, sz, r=.05, seg=2):
    """Malla (compartida) de caja redondeada centrada en el origen."""
    k = ('caja', round(sx, 3), round(sy, 3), round(sz, 3), round(r, 3), seg)
    if k not in _mallas:
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        r2 = min(r, min(sx, sy, sz) * .48)
        if r2 > 0:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r2, segments=seg, affect='EDGES', profile=.5)
        _mallas[k] = de_bmesh('caja', bm)
    return _mallas[k]

def m_cil(r1, r2, h, n=20, bisel=0):
    """Cilindro/cono (r1 abajo, r2 arriba) centrado; eje Z."""
    k = ('cil', round(r1, 3), round(r2, 3), round(h, 3), n, round(bisel, 3))
    if k not in _mallas:
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r1, radius2=r2, depth=h)
        if bisel:
            ar = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .8]
            bmesh.ops.bevel(bm, geom=ar, offset=bisel, segments=2, affect='EDGES', profile=.5)
        _mallas[k] = de_bmesh('cil', bm)
    return _mallas[k]

def m_bola(r, sub=2):
    k = ('bola', round(r, 3), sub)
    if k not in _mallas:
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub + 1, radius=r)
        _mallas[k] = de_bmesh('bola', bm)
    return _mallas[k]

# atajos: posición en ejes de Blender relativa al padre
def caja(padre, loc, dim, mat, r=.05, rot=(0, 0, 0)):
    return obj('caja', m_caja(*dim, r=r), mat, padre, loc, rot)

def cil(padre, loc, r1, h, mat, r2=None, n=20, rot=(0, 0, 0), bisel=0):
    return obj('cil', m_cil(r1, r1 if r2 is None else r2, h, n, bisel), mat, padre, loc, rot)

def bola(padre, loc, r, mat, esc=(1, 1, 1), sub=2, rot=(0, 0, 0)):
    return obj('bola', m_bola(r, sub), mat, padre, loc, rot, esc)

def tubo(padre, puntos, radio, mat, res=4):
    """Curva tubular (cuerdas, tallos, redes) por puntos en ejes de Blender."""
    cu = bpy.data.curves.new('tubo', 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = radio; cu.bevel_resolution = 1; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(puntos) - 1)
    for i, p in enumerate(puntos): sp.points[i].co = (*p, 1)
    cu.materials.append(mat)
    return obj('tubo', cu, None, padre)
