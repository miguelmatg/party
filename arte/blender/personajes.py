"""Personajes de «Party»: cabezones con acabado de figura de coleccionista.

Uso:  /tmp/bl/bin/python personajes.py [reina|pirata|juntos ...] [--previa]

Estructura por piezas (cada una recibe el color como parámetro y cuelga de un padre):
  cabeza, orejas, ojos, cejas, boca, nariz (dentro de cabeza) / pelo_*, barba /
  gorro_* (corona, pañuelo) / extra (parche, pendiente) / ropa (vestido, rayas+chaleco) /
  brazo + mano, botas, zapatos.
`reina()` y `pirata()` devuelven un vacío padre colocable (pies en z=0, mira a -Y).
Ejes Blender: (x, y, z) three -> (x, -z, y).
"""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

V = Vector
PI = math.pi
SALIDA = '/tmp/arte'


# ---------------------------------------------------------------- materiales
def lineal(h):
    """'#rrggbb' sRGB -> RGBA lineal."""
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


def mezcla(a, b, t):
    ca, cb = ([int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in (a, b))
    return '#' + ''.join('%02x' % round(x + (y - x) * t) for x, y in zip(ca, cb))


_mats = {}


def material(nombre, color, rug=.6, metal=0., sss=0., brillo=0., barniz=0., relieve=0., escala=60,
             emision=0., atributo=False, variacion=.0, rayas=None):
    """Principled con relieve de ruido (tejido/poro), atributo de color y rayas horizontales."""
    clave = (nombre, color, rug, metal, sss, brillo, barniz, relieve, escala, emision, atributo, variacion,
             str(rayas))
    if clave in _mats:
        return _mats[clave]
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    N, L = nt.nodes.new, nt.links.new
    b.inputs['Base Color'].default_value = lineal(color)
    b.inputs['Roughness'].default_value = rug
    b.inputs['Metallic'].default_value = metal
    if sss:
        b.inputs['Subsurface Weight'].default_value = 1
        b.inputs['Subsurface Scale'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (1, .45, .25)
    if brillo:  # terciopelo / tela
        b.inputs['Sheen Weight'].default_value = brillo
        b.inputs['Sheen Roughness'].default_value = .4
        b.inputs['Sheen Tint'].default_value = lineal(mezcla(color, '#ffffff', .35))
    if barniz:
        b.inputs['Coat Weight'].default_value = barniz
        b.inputs['Coat Roughness'].default_value = .08
    if emision:
        b.inputs['Emission Color'].default_value = lineal(color)
        b.inputs['Emission Strength'].default_value = emision
    coord = N('ShaderNodeTexCoord')
    salida = None
    if atributo:
        a = N('ShaderNodeAttribute')
        a.attribute_name = 'col'
        salida = a.outputs['Color']
    if rayas:  # (color2, periodo, fracción, desfase) en coordenada Z del objeto
        c2, per, frac, des = rayas
        sep = N('ShaderNodeSeparateXYZ')
        L(coord.outputs['Object'], sep.inputs[0])
        f = N('ShaderNodeMath')
        f.operation = 'MULTIPLY_ADD'
        f.inputs[1].default_value = 1 / per
        f.inputs[2].default_value = des
        L(sep.outputs['Z'], f.inputs[0])
        fr = N('ShaderNodeMath')
        fr.operation = 'FRACT'
        L(f.outputs[0], fr.inputs[0])
        lt = N('ShaderNodeMath')
        lt.operation = 'LESS_THAN'
        lt.inputs[1].default_value = frac
        L(fr.outputs[0], lt.inputs[0])
        mx = N('ShaderNodeMix')
        mx.data_type = 'RGBA'
        mx.inputs['A'].default_value = lineal(color)
        mx.inputs['B'].default_value = lineal(c2)
        L(lt.outputs[0], mx.inputs['Factor'])
        salida = mx.outputs['Result']
    if variacion:
        n = N('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = 5
        L(coord.outputs['Object'], n.inputs['Vector'])
        r = N('ShaderNodeMapRange')
        r.inputs['From Min'].default_value = .3
        r.inputs['From Max'].default_value = .7
        r.inputs['To Min'].default_value = 1 - variacion
        r.inputs['To Max'].default_value = 1 + variacion
        L(n.outputs['Fac'], r.inputs['Value'])
        h = N('ShaderNodeHueSaturation')
        if salida:
            L(salida, h.inputs['Color'])
        else:
            h.inputs['Color'].default_value = lineal(color)
        L(r.outputs[0], h.inputs['Value'])
        salida = h.outputs['Color']
    if salida:
        L(salida, b.inputs['Base Color'])
    if relieve:
        n = N('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = escala
        n.inputs['Detail'].default_value = 1
        L(coord.outputs['Object'], n.inputs['Vector'])
        bu = N('ShaderNodeBump')
        bu.inputs['Strength'].default_value = .6
        bu.inputs['Distance'].default_value = relieve
        L(n.outputs['Fac'], bu.inputs['Height'])
        L(bu.outputs['Normal'], b.inputs['Normal'])
    _mats[clave] = m
    return m


def tela(color, **k):
    return material('tela', color, k.pop('rug', .75), brillo=k.pop('brillo', .25), relieve=.006, escala=55,
                    variacion=.06, **k)


def oro():
    return material('oro', '#ffc540', .24, metal=1, relieve=.002, escala=30)


def cuero(color):
    return material('cuero', color, .42, relieve=.006, escala=35, variacion=.12)


def mat_pelo(color):
    return material('pelo', color, .44, relieve=.005, escala=22, variacion=.22)


# ---------------------------------------------------------------- geometría
def vacio(nombre, padre=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(nombre, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = padre
    o.location = loc
    o.rotation_euler = rot
    return o


def malla(verts, caras, mat, padre, nombre='m', suave=True, loc=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata([tuple(v) for v in verts], [], caras)
    me.update()
    if suave:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = padre
    o.location = loc
    o.rotation_euler = rot
    return o


def modif(o, tipo, **k):
    m = o.modifiers.new(tipo, tipo)
    for a, b in k.items():
        setattr(m, a, b)
    return m


def grosor(o, e, bisel=True):
    modif(o, 'SOLIDIFY', thickness=e, offset=0, use_even_offset=False)
    if bisel:
        modif(o, 'BEVEL', width=e * .35, segments=2, limit_method='ANGLE')
    return o


def rejilla(nu, nv, f, cerrar_u=False):
    """Superficie paramétrica f(u,v), u,v en [0,1]."""
    cu = nu if cerrar_u else nu + 1
    verts = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(cu)]
    caras = [(j * cu + i, j * cu + (i + 1) % cu, (j + 1) * cu + (i + 1) % cu, (j + 1) * cu + i)
             for j in range(nv) for i in range(nu)]
    return verts, caras


def elipsoide(c, r, rot=None, n=32, m=20):
    """(verts, caras) de un elipsoide; polos en Z local."""
    c = V(c)
    R = rot or Matrix.Identity(3)
    verts = [c + R @ V((0, 0, -r[2]))]
    for j in range(1, m):
        f = -PI / 2 + PI * j / m
        for i in range(n):
            t = 2 * PI * i / n
            verts.append(c + R @ V((r[0] * math.cos(f) * math.cos(t), r[1] * math.cos(f) * math.sin(t),
                                    r[2] * math.sin(f))))
    verts.append(c + R @ V((0, 0, r[2])))
    caras = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    for j in range(m - 2):
        a, b = 1 + j * n, 1 + (j + 1) * n
        caras += [(a + i, a + (i + 1) % n, b + (i + 1) % n, b + i) for i in range(n)]
    u = 1 + (m - 2) * n
    caras += [(u + i, u + (i + 1) % n, len(verts) - 1) for i in range(n)]
    return verts, caras


def bola(c, r, mat, padre, rot=None, n=32, m=20):
    if not hasattr(r, '__len__'):
        r = (r, r, r)
    return malla(*elipsoide(c, r, rot, n, m), mat, padre)


def catmull(pts, paso=8):
    p = [V(q) for q in pts]
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for k in range(paso):
            t = k / paso
            out.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                             + (-a + 3 * b - 3 * c + d) * t ** 3))
    out.append(p[-2])
    return out


def interp(vals, t):
    """Interpola linealmente una lista de radios en t∈[0,1]."""
    x = t * (len(vals) - 1)
    i = min(int(x), len(vals) - 2)
    return vals[i] + (vals[i + 1] - vals[i]) * (x - i)


def tubo_datos(pts, radios, n=12, aplana=1., surcos=0, prof=0., fuera=None, paso=8, pliegues=()):
    """Tubo suave con radio variable. `fuera(p)` orienta la sección aplanada (normal exterior)."""
    c = catmull(pts, paso) if paso else [V(q) for q in pts]
    if not hasattr(radios, '__len__'):
        radios = [radios, radios]
    N = len(c)
    tang = [(c[min(i + 1, N - 1)] - c[max(i - 1, 0)]).normalized() for i in range(N)]
    ref = V((0, 0, 1)) if abs(tang[0].z) < .9 else V((1, 0, 0))
    nor = tang[0].orthogonal().normalized() if not ref else (ref - tang[0] * ref.dot(tang[0])).normalized()
    verts = []
    for i in range(N):
        t = tang[i]
        if fuera:
            f = fuera(c[i])
            nor = f - t * f.dot(t)
        else:
            nor = nor - t * nor.dot(t)
        nor.normalize()
        bi = t.cross(nor)
        s = i / (N - 1)
        r = interp(radios, s)
        for a, (amp, donde, ancho, freq) in enumerate(pliegues):
            r *= 1 + amp * math.exp(-((s - donde) / ancho) ** 2) * math.sin(s * freq)
        for k in range(n):
            ph = 2 * PI * k / n
            rr = r * (1 + prof * (abs(math.sin(ph * surcos / 2)) - .6)) if surcos else r
            verts.append(c[i] + bi * (math.cos(ph) * rr) + nor * (math.sin(ph) * rr * aplana))
    caras = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k)
             for i in range(N - 1) for k in range(n)]
    # tapas redondeadas
    for fin, signo in ((0, -1), (N - 1, 1)):
        p = len(verts)
        verts.append(c[fin] + tang[fin] * signo * interp(radios, 0 if fin == 0 else 1) * .6)
        base = fin * n
        for k in range(n):
            q = (base + k, base + (k + 1) % n, p)
            caras.append(q if signo > 0 else q[::-1])
    return verts, caras


def tubo(pts, radios, mat, padre, **k):
    return malla(*tubo_datos(pts, radios, **k), mat, padre)


def fundir(partes, voxel, mat, padre, suavizar=6, factor=.6, nombre='f', esculpir=None):
    """Une volúmenes (verts,caras) con remallado voxel: forma orgánica continua."""
    verts, caras = [], []
    for v, f in partes:
        n = len(verts)
        verts += v
        caras += [tuple(i + n for i in c) for c in f]
    o = malla(verts, caras, mat, None, nombre)
    modif(o, 'REMESH', mode='VOXEL', voxel_size=voxel, use_smooth_shade=True)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    viejo = o.data
    o.modifiers.clear()
    o.data = me
    bpy.data.meshes.remove(viejo)
    if not me.materials:
        me.materials.append(mat)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3).astype(np.float64)
    ar = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get('vertices', ar)
    ar = ar.reshape(-1, 2)
    grado = np.bincount(ar.ravel(), minlength=len(co))[:, None]
    for _ in range(suavizar):  # suavizado laplaciano
        s = np.zeros_like(co)
        np.add.at(s, ar[:, 0], co[ar[:, 1]])
        np.add.at(s, ar[:, 1], co[ar[:, 0]])
        co += factor * (s / np.maximum(grado, 1) - co)
    if esculpir:
        co = esculpir(co)
    me.vertices.foreach_set('co', co.astype(np.float32).ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.update()
    o.parent = padre
    return o


def pintar(o, f):
    """Atributo de color por vértice: f(co) -> RGBA lineal."""
    at = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(o.data.vertices):
        at.data[i].color = f(v.co)


def arbol(o):
    me = o.data
    return BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])


class Sup:
    """Consultas sobre la superficie de la cabeza (coordenadas locales)."""

    def __init__(s, o):
        s.bvh = arbol(o)

    def frente(s, x, z, sep=0.):
        h, n, *_ = s.bvh.ray_cast(V((x, -3, z)), V((0, 1, 0)))
        if h is None:
            h, n, *_ = s.bvh.find_nearest(V((x, -.5, z)))
        return h + n * sep

    def radial(s, d, sep=0.):
        d = V(d).normalized()
        h, n, *_ = s.bvh.ray_cast(d * 3, -d)
        return h + d * sep


def costura(pts, color, padre, r=.0065, largo=.028, hueco=.02):
    """Pespunte: guiones a lo largo de una curva."""
    c = catmull(pts, 12)
    m = material('hilo', color, .7)
    acc, ini = 0., 0
    pintando = True
    for i in range(1, len(c)):
        acc += (c[i] - c[i - 1]).length
        if acc >= (largo if pintando else hueco):
            if pintando:
                tubo(c[ini:i + 1], r, m, padre, n=6, paso=0)
            pintando = not pintando
            acc, ini = 0., i


# ---------------------------------------------------------------- cabeza y cara
def cabeza(padre, piel, rubor='#ff6f6a', nariz=(.105, .11, .092), mandibula=.13, menton=.045):
    """Cráneo, mejillas, mandíbula y nariz en una sola piel. Devuelve (objeto, Sup)."""
    partes = [elipsoide((0, 0, 0), (.76, .70, .72), n=64, m=48),
              elipsoide((0, -.655, -.085), nariz, n=32, m=24),
              elipsoide((0, -.65, -.03), (.05, .065, .11), n=24, m=16)]

    def esculpe(co):
        x, y, z = co[:, 0], co[:, 1], co[:, 2]
        bajo = np.clip(-z / .72, 0, 1)
        co[:, 0] *= 1 - mandibula * bajo ** 2  # mandíbula que estrecha
        co[:, 1] *= 1 - .06 * bajo ** 2
        x, y, z = co[:, 0].copy(), co[:, 1].copy(), co[:, 2].copy()
        n = co / np.linalg.norm(co, axis=1)[:, None]

        def bulto(c, r, a):
            d2 = (x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2
            co[:] += n * (a * np.exp(-d2 / r ** 2))[:, None]

        for s in (1, -1):
            bulto((s * .43, -.50, -.22), .19, .055)   # mejillas
            bulto((s * .27, -.64, .07), .15, -.045)   # cuencas
            bulto((s * .28, -.62, .30), .16, .018)    # arco de la ceja
            bulto((s * .048, -.74, -.13), .028, -.012)  # aletas
        bulto((0, -.58, -.55), .16, menton)
        bulto((0, -.66, -.24), .07, -.016)            # surco sobre el labio
        return co

    m = material('piel', piel, .46, sss=.07, atributo=True, relieve=.0025, escala=45)
    o = fundir(partes, .018, m, padre, suavizar=10, esculpir=esculpe, nombre='cabeza')
    base = np.array(lineal(piel))
    rosa = np.array(lineal(rubor))

    def color(p):
        t = 0.
        for s in (1, -1):
            t += .62 * math.exp(-((p - V((s * .45, -.52, -.17))).length / .15) ** 2)
        t += .35 * math.exp(-((p - V((0, -.77, -.09))).length / .09) ** 2)
        c = base + (rosa - base) * min(t, .8)
        return tuple(c)

    pintar(o, color)
    return o, Sup(o)


def oreja(padre, piel, lado):
    """Oreja con hélix, concha, trago y lóbulo."""
    s = lado
    P = lambda x, y, z: V((s * x, y, z))
    # contorno redondeado: arco de elipse abierto hacia la cara
    helix = []
    for t in np.linspace(-.75, 1.22, 12) * PI:
        y, z = .045 + .10 * math.cos(t - PI * .12), -.025 + .135 * math.sin(t - PI * .12)
        helix.append(P(.775 + .055 * max(0, math.cos(t)) + .02, y - .01, z))
    partes = [tubo_datos(helix, [.03, .042, .042, .042, .03], n=12),
              elipsoide((s * .765, .045, -.025), (.04, .115, .15)),
              elipsoide((s * .77, .005, -.13), (.045, .065, .06)),
              elipsoide((s * .775, -.035, -.055), (.038, .032, .034))]
    return fundir(partes, .009, material('oreja', mezcla(piel, '#e0705c', .16), .46, sss=.025), padre, suavizar=3)


def ojo(padre, sup, lado, iris, piel, x=.275, z=.075, parpado=.62, pestanas=False, inclina=0.,
        mirada=(-.012, -.012)):
    """Globo con iris pintado, brillos, párpado superior con grosor y pestañas."""
    s = lado
    r = V((.15, .105, .185))
    c = sup.frente(s * x, z)
    c = V((s * x, c.y + .04, z))
    verts, caras = rejilla(128, 110, lambda u, t: (lambda v: c + V((
        r.x * math.sin(v * PI) * math.cos(u * 2 * PI), -r.y * math.cos(v * PI),
        r.z * math.sin(v * PI) * math.sin(u * 2 * PI))))(t ** 1.7), cerrar_u=True)
    g = malla(verts, caras, material('ojo', '#ffffff', .12, atributo=True, barniz=.6), padre)
    cx, cz = c.x + mirada[0] * (1 if s > 0 else .3), c.z + mirada[1]
    blanco, borde, medio, claro, negro = (np.array(lineal(h)) for h in
                                          ('#fbf8f4', mezcla(iris, '#000000', .65), iris,
                                           mezcla(iris, '#ffffff', .45), '#140c10'))

    def color(p):
        dx, dz = p.x - cx, p.z - cz
        d = math.hypot(dx, dz * .92)
        if p.y > c.y or d > .103:
            return tuple(blanco)
        if d > .087:
            return tuple(borde)
        if d < .052:
            return tuple(negro)
        t = max(0, min(1, .5 - dz / .1))
        return tuple(medio + (claro - medio) * t * t)

    pintar(g, color)
    sy = lambda a, b: c.y - r.y * math.sqrt(max(0, 1 - a * a - b * b))
    luz = material('brillo', '#ffffff', .3, emision=1.1)
    for dx, dz, rr in ((-.035, .048, .027), (.038, -.035, .012)):
        px, pz = cx + dx, cz + dz
        bola((px, sy((px - c.x) / r.x, (pz - c.z) / r.z) - .004, pz), (rr, .008, rr), luz, padre, n=16, m=10)

    # párpado superior: casquete algo mayor que el globo por encima de la línea `lid`
    def lid(a):
        return parpado - .16 * a * a + inclina * a * s

    k = 1.09

    def pp(u, v):
        a = -.995 + 1.99 * u
        tope = math.sqrt(max(0, 1 - a * a))
        b0 = min(lid(a), tope)
        b = b0 + (tope - b0) * v
        d = math.sqrt(max(0, 1 - a * a - b * b))
        return c + V((a * r.x * k, -d * r.y * k - .002, b * r.z * k))

    grosor(malla(*rejilla(32, 12, pp), material('parpado', mezcla(piel, '#d9705f', .16), .46, sss=.07), padre),
           .012, False)
    borde_p = []
    for i in range(13):
        a = -.93 + 1.86 * i / 12
        b = min(lid(a), math.sqrt(1 - a * a))
        borde_p.append(pp((a + .995) / 1.99, 0) + V((0, -.007, -.004)))
    linea = material('pestaña', '#2a1518', .45)
    tubo(borde_p, [.005, .012, .014, .012, .007] if pestanas else [.005, .01, .012, .01, .005], linea, padre, n=8, paso=4)
    if pestanas:
        ext = borde_p[-3:] if s > 0 else borde_p[:3][::-1]
        for i, p in enumerate(ext):
            d = V((s * (.035 + .018 * i), -.018, .052 - .016 * i))
            tubo([p, p + d * .65, p + d + V((s * .006, 0, .022))], [.014, .009, .002], linea, padre, n=8)
    # párpado inferior
    inf = []
    for i in range(9):
        a = -.72 + 1.44 * i / 8
        b = -.86 + .12 * a * a
        d = math.sqrt(max(0, 1 - a * a - b * b))
        inf.append(c + V((a * r.x * 1.03, -d * r.y * 1.03, b * r.z)))
    tubo(inf, [.003, .012, .014, .012, .003], material('piel2', piel, .46, sss=.07), padre, n=8)
    return c


def ceja(padre, sup, pts, color, gordo=.036):
    """Ceja con volumen: tres mechones sobre la piel. pts = [(x,z)...]."""
    m = mat_pelo(color)
    for dz, k, sep in ((0, 1., .022), (.018, .6, .027), (-.014, .55, .02)):
        c = [sup.frente(x, z + dz, sep) for x, z in pts]
        tubo(c, [gordo * k * .55, gordo * k, gordo * k * .8, gordo * k * .2], m, padre, n=10, aplana=.6,
             surcos=5, prof=.25, fuera=lambda p: p.normalized())


def boca(padre, sup, x0=0., z0=-.27, ancho=.17, hondo=.13, curva=.06, ladeo=0., labio='#c4495a',
         dientes=True, diente_oro=False, gordo=.019):
    """Boca abierta modelada: cavidad, dientes, lengua y labios."""
    zt = lambda a: z0 + curva * a * a + ladeo * a
    zb = lambda a: z0 - hondo * (1 - a * a) + curva * a * a + ladeo * a

    def parche(a0, a1, f0, f1, sep, mat, nu=28, nv=10):
        def f(u, v):
            a = a0 + (a1 - a0) * u
            h, l = zt(a), zb(a)
            return sup.frente(x0 + a * ancho, h + (l - h) * (f0 + (f1 - f0) * v), sep)
        return malla(*rejilla(nu, nv, f), mat, padre)

    parche(-1, 1, 0, 1, .006, material('cavidad', '#4d1020', .6))
    parche(-.55, .55, .6, .96, .012, material('lengua', '#e8616e', .45, sss=.03))
    if dientes:
        blanco = material('diente', '#fffaf0', .18, barniz=.4)
        trozos = ((-.78, -.41), (-.39, -.01), (.01, .39), (.41, .78))
        for i, (a, b) in enumerate(trozos):
            grosor(parche(a, b, .02, .3, .017, oro() if diente_oro and i == 2 else blanco, 8, 4), .008)
    lm = material('labio', labio, .32, sss=.04)
    arriba = [sup.frente(x0 + a * ancho, zt(a), .016) for a in np.linspace(-1, 1, 13)]
    abajo = [sup.frente(x0 + a * ancho, zb(a), .016) for a in np.linspace(-1, 1, 13)]
    tubo(arriba, [gordo * .45, gordo * .9, gordo * .75, gordo * .9, gordo * .45], lm, padre, n=10)
    tubo(abajo, [gordo * .45, gordo * 1.1, gordo * 1.35, gordo * 1.1, gordo * .45], lm, padre, n=10)
    for a in (-1, 1):  # comisuras
        p = sup.frente(x0 + a * (ancho + .012), zt(a) + .012, .008)
        tubo([sup.frente(x0 + a * (ancho - .005), zt(a) - .016, .008), p,
              sup.frente(x0 + a * ancho, zt(a) + .04, .008)], [.003, .009, .002], lm, padre, n=6)


# ---------------------------------------------------------------- pelo
def mecha(padre, pts, ancho, mat, fino=.55, surcos=7, prof=.32, radios=None):
    """Mechón esculpido: tubo aplanado y acanalado que acaba en punta."""
    r = radios or [ancho * .55, ancho, ancho * .9, ancho * .55, ancho * .06]
    return tubo(pts, r, mat, padre, n=22, aplana=fino, surcos=surcos, prof=prof, paso=6,
                fuera=lambda p: p.normalized() if p.length > 1e-4 else V((0, -1, 0)))


def arco(sup, a, b, sep=(.03, .03), n=6, comba=0.):
    """Puntos sobre la cabeza entre las direcciones a y b (slerp)."""
    a, b = V(a).normalized(), V(b).normalized()
    eje = a.cross(b).normalized()
    ang = a.angle(b)
    out = []
    for i in range(n):
        t = i / (n - 1)
        d = Matrix.Rotation(ang * t, 3, eje) @ a
        d = (d + eje * comba * math.sin(PI * t)).normalized()
        out.append(sup.radial(d, sep[0] + (sep[1] - sep[0]) * t + .02 * math.sin(PI * t)))
    return out


def pelo_mono(padre, sup, color, cinta, lado_mono=(.74, .06, .34)):
    """Raya en medio, mechones peinados hacia dos moños altos con lazo."""
    m = mat_pelo(color)
    rnd = random.Random(7)

    def cuero_cabelludo(u, v):  # base bajo los mechones: que no asome la piel
        a = u * 2 * PI
        z0 = math.asin(max(-.9, .04 + .68 * max(0, -math.sin(a)) ** 1.5 - .3 * max(0, math.sin(a))))
        f = z0 + (PI / 2 - z0) * v
        return sup.radial((math.cos(f) * math.cos(a), math.cos(f) * math.sin(a), math.sin(f)), .014)

    malla(*rejilla(64, 20, cuero_cabelludo, cerrar_u=True), m, padre)
    for s in (1, -1):
        mono = V((s * lado_mono[0], lado_mono[1], lado_mono[2]))
        dm = mono.normalized()
        # de la raya (frente -> coronilla -> nuca) hacia el moño
        raya = [(.01, -.70, .66), (.02, -.50, .86), (.02, -.24, .97), (.02, .05, 1), (.02, .36, .93),
                (.02, .65, .75), (.02, .88, .46), (.02, .97, .1), (.02, .93, -.24)]
        for i, (x, y, z) in enumerate(raya):
            fin = dm + V((0, 0, -.06))
            pts = arco(sup, (s * x, y, z), fin, (.018, .05), 7, comba=-s * .07 if i < 3 else 0)
            mecha(padre, pts, .125 + rnd.random() * .02, m, fino=.42)
        # flequillo ladeado que enmarca la cara
        for ini, fin, w, sp in (((.02, -.74, .66), (.62, -.60, .40), .10, .05),
                                ((.10, -.66, .74), (.80, -.48, .16), .085, .04)):
            mecha(padre, arco(sup, (s * ini[0], ini[1], ini[2]), (s * fin[0], fin[1], fin[2]), (.022, sp), 6,
                              comba=0), w, m, fino=.5)
        # tirabuzón suelto delante de la oreja
        base = sup.radial((s * .86, -.42, .16), .035)
        pts = [base]
        for i in range(1, 22):
            t = i / 21
            a = t * 2.4 * PI
            pts.append(base + V((s * (.03 * t + .045 * math.sin(a) * t), -.035 * t - .045 * (1 - math.cos(a)) * .5,
                                 -.52 * t)))
        mecha(padre, pts, .045, m, fino=.8, surcos=5, radios=[.035, .048, .042, .032, .006])
        # moño: núcleo y mechones enrollados
        bm = mono + dm * .13
        bola(bm, .215, m, padre)
        eje = dm
        u = eje.orthogonal().normalized()
        w = eje.cross(u)
        for k in range(7):
            pts = []
            for i in range(9):
                t = i / 8
                ang = k * 2 * PI / 7 + t * 3.4
                lat = -.35 + t * 1.65
                pts.append(bm + (u * math.cos(ang) + w * math.sin(ang)) * .215 * math.cos(lat)
                           + eje * .215 * math.sin(lat))
            tubo(pts, [.035, .072, .07, .052, .008], m, padre, n=18, aplana=.6, surcos=5, prof=.3,
                 fuera=lambda p, c=bm: (p - c).normalized())
        # cinta y lazo
        aro = [bm - eje * .13 + (u * math.cos(t) + w * math.sin(t)) * .215 for t in np.linspace(0, 2 * PI, 25)]
        tubo(aro, .036, tela(cinta, rug=.45), padre, n=10, aplana=.5, fuera=lambda p, c=bm: (p - c).normalized())
        lazo(padre, sup.radial((s * .82, -.52, .40), .17) + V((s * .04, -.02, 0)), cinta, .17,
             Matrix.Rotation(s * .45, 3, 'Z') @ Matrix.Rotation(-s * .25, 3, 'Y'))


def lazo(padre, c, color, t, R=None):
    """Lazo de cinta: dos bucles, nudo y dos colas."""
    R = R or Matrix.Identity(3)
    m = tela(color, rug=.45)
    c = V(c)
    P = lambda x, y, z: c + R @ V((x * t, y * t, z * t))
    frente = lambda p: R @ V((0, -1, 0))
    for s in (1, -1):
        bucle = [P(0, 0, 0), P(s * .45, -.05, .36), P(s * .95, -.04, .30), P(s * .98, 0, -.12),
                 P(s * .55, -.03, -.24), P(0, 0, -.02)]
        tubo(bucle, [.10 * t, .26 * t, .32 * t, .32 * t, .26 * t, .10 * t], m, padre, n=12, aplana=.3,
             fuera=frente)
        tubo([P(s * .08, 0, -.08), P(s * .34, -.06, -.55), P(s * .40, 0, -1.05)], [.12 * t, .18 * t, .22 * t],
             m, padre, n=10, aplana=.22, fuera=frente)
    bola(P(0, -.08, 0), (.19 * t, .16 * t, .21 * t), m, padre, rot=R)


# ---------------------------------------------------------------- gorros
def gorro_corona(padre, color_terciopelo='#b1123f', loc=(0, .02, .66), rot=(-.10, .06, 0)):
    """Corona de oro con florones, perlas, gemas engastadas y bonete de terciopelo."""
    g = vacio('corona', padre, loc, rot)
    R, n = .36, 5
    o = oro()

    def alto(t):  # perfil del borde superior
        f = ((t * n / (2 * PI) + .25 * 0) % 1)
        pico = max(0, 1 - abs(f - .5) * 2)
        return .17 + .21 * pico ** 1.7

    ang = lambda u: u * 2 * PI - PI / 2 - PI / n

    def banda(u, v):
        t = u * 2 * PI
        a = ang(u)
        h = alto(t)
        z = v * h
        r = R * (1 + .10 * (z / .36))
        return V((r * math.cos(a), r * math.sin(a), z))

    grosor(malla(*rejilla(160, 8, banda, cerrar_u=True), o, g), .035)
    ribete = [banda(i / 160, 1) for i in range(161)]
    tubo(ribete, .019, o, g, n=8, paso=0)
    for z, r in ((.005, .037), (.115, .018)):
        aro = [V((R * (1 + .10 * z / .36) * math.cos(t) * 1.01, R * (1 + .10 * z / .36) * math.sin(t) * 1.01, z))
               for t in np.linspace(0, 2 * PI, 97)]
        tubo(aro, r, o, g, n=10, paso=0)
    perla = material('perla', '#fff4ec', .16, barniz=.8, sss=.02)
    gemas = ['#e8123c', '#1569e0', '#0fae6a', '#1569e0', '#0fae6a']
    for i in range(n):
        u = (i + .5) / n
        a = ang(u)
        d = V((math.cos(a), math.sin(a), 0))
        bola(banda(u, 1) + V((0, 0, .045)), .058, o, g)
        bola(banda(u, 1) + V((0, 0, .115)), .036, perla, g)
        gema(g, d * (R * 1.06) + V((0, 0, .11)), d, gemas[i], (.062, .082))
        av = ang(u + .5 / n)
        dv = V((math.cos(av), math.sin(av), 0))
        gema(g, dv * (R * 1.035) + V((0, 0, .062)), dv, '#ffd9f0', (.028, .028))
    for i in range(30):  # perlitas de la base
        a = i / 30 * 2 * PI
        bola((math.cos(a) * R * 1.07, math.sin(a) * R * 1.07, .005), .022, perla, g, n=10, m=8)
    terc = material('terciopelo', color_terciopelo, .85, brillo=.8, relieve=.004, escala=70)

    def bonete(u, v):
        a = u * 2 * PI
        f = v * PI / 2
        pl = 1 + .07 * abs(math.sin(a * 4)) * math.sin(f * 1.6)
        return V((R * .97 * math.cos(f) * math.cos(a) * pl, R * .97 * math.cos(f) * math.sin(a) * pl,
                  .06 + .33 * math.sin(f) ** .85))

    malla(*rejilla(64, 14, bonete, cerrar_u=True), terc, g)
    for k in range(4):  # arcos del bonete
        a = k * PI / 4 + PI / 8
        tubo([V((math.cos(a) * R * math.cos(f), math.sin(a) * R * math.cos(f), .12 + .29 * math.sin(f)))
              for f in np.linspace(0, PI, 17)], .02, o, g, n=8, paso=0)
    bola((0, 0, .44), .062, o, g)
    bola((0, 0, .52), .03, o, g)
    return g


def gema(padre, pos, normal, color, tam):
    """Cabujón facetado con engaste."""
    q = V((0, -1, 0)).rotation_difference(normal).to_matrix()
    rx, rz = tam
    m = material('gema', color, .06, metal=.55, barniz=1, emision=.08)
    o = bola((0, 0, 0), (rx, .035, rz), m, padre, n=10, m=6)
    o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons))
    o.rotation_euler = q.to_euler()
    o.location = pos
    aro = [pos + q @ V((math.cos(t) * rx * 1.12, 0, math.sin(t) * rz * 1.12)) for t in np.linspace(0, 2 * PI, 25)]
    tubo(aro, .012, oro(), padre, n=8, paso=0)
    bola(pos + q @ V((-rx * .35, -.036, rz * .35)), .009, material('brillo', '#ffffff', .3, emision=1.1), padre,
         n=8, m=6)


def gorro_panuelo(padre, sup, color='#e02a2c', lunar='#fff6ea', nudo_lado=1):
    """Pañuelo ceñido con pliegues, dobladillo, lunares, nudo y dos puntas."""
    m = tela(color, brillo=.2)
    inclina = .20  # sube por delante

    def borde_z(a):  # altura (dirección) del borde según acimut; a=-pi/2 es el frente
        frente = max(0, -math.sin(a))
        return .10 + .54 * frente ** 1.3

    def direccion(u, v):
        a = u * 2 * PI
        z0 = math.asin(borde_z(a)) if borde_z(a) < 1 else PI / 2
        f = z0 + (PI / 2 - z0) * v
        return V((math.cos(f) * math.cos(a), math.cos(f) * math.sin(a), math.sin(f)))

    nudo_d = V((nudo_lado * .93, .22, .24)).normalized()

    def tela_p(d):
        dn = (d - nudo_d)
        tir = math.exp(-(dn.length / .65) ** 2)  # pliegues que convergen en el nudo
        lat = nudo_d.orthogonal().normalized()
        lat2 = nudo_d.cross(lat)
        ang = math.atan2(dn.dot(lat), dn.dot(lat2))
        pl = .022 * tir * math.sin(ang * 9) + .006 * noise.noise(d * 4.2)
        return sup.radial(d, .05 + pl + .025 * max(0, d.z) ** 2)

    o = grosor(malla(*rejilla(128, 28, lambda u, v: tela_p(direccion(u, v * .995)), cerrar_u=True), m, padre),
               .022, False)
    cima = tela_p(V((0, 0, 1)))
    bola(cima - V((0, 0, .02)), (.09, .09, .025), m, padre)
    borde = [tela_p(direccion(i / 96, 0)) for i in range(97)]
    tubo(borde, .032, m, padre, n=10, aplana=.7, paso=0, fuera=lambda p: p.normalized())
    costura([tela_p(direccion(i / 48, .09)) * 1.014 for i in range(49)], mezcla(color, '#ffffff', .45), padre)
    # lunares conformados a la tela
    dots = material('lunar', lunar, .65)
    rnd = random.Random(3)
    puestos = []
    for i in range(420):
        z = 1 - (i + .5) / 420 * 1.1
        t = i * 2.39996
        d = V((math.cos(t) * math.sqrt(1 - z * z), math.sin(t) * math.sqrt(1 - z * z), z))
        a = math.atan2(d.y, d.x) % (2 * PI)
        if d.z < borde_z(a) + .14 or (d - nudo_d).length < .25:
            continue
        if any((d - q).length < .27 for q in puestos):
            continue
        puestos.append(d)
        u_ = d.orthogonal().normalized()
        w_ = d.cross(u_)
        r = .05 + rnd.random() * .016

        def disco(u, v, d=d, u_=u_, w_=w_, r=r):
            dd = (d + (u_ * math.cos(u * 2 * PI) + w_ * math.sin(u * 2 * PI)) * (r / .78) * max(v, .02)).normalized()
            return tela_p(dd) + dd * .0145

        malla(*rejilla(16, 3, disco, cerrar_u=True), dots, padre)
    # nudo y puntas
    n0 = sup.radial(nudo_d, .11)
    nudo = [elipsoide(n0, (.125, .135, .118)),
            elipsoide(n0 + V((nudo_lado * .02, -.05, .06)), (.07, .07, .055)),
            elipsoide(n0 + V((nudo_lado * .02, .06, -.04)), (.07, .08, .055))]
    fundir(nudo, .012, m, padre, suavizar=3)
    tubo([n0 + V((nudo_lado * .06, -.075, .075)), n0 + V((nudo_lado * .10, 0, .02)),
          n0 + V((nudo_lado * .06, .07, -.075))], .012, material('pliegue', mezcla(color, '#000000', .3), .8), padre,
         n=8)
    for fin, w in (((.42, -.12, .10), .16), ((.32, .08, -.42), .15)):
        f = V((nudo_lado * fin[0], fin[1], fin[2]))
        pts = [n0, n0 + f * .45 + V((0, 0, .07)), n0 + f * .8 + V((0, .02, .01)), n0 + f * 1.08]
        o = tubo(pts, [.05, w * .85, w, .012], m, padre, n=20, aplana=.18, surcos=4, prof=.35,
                 fuera=lambda p: V((0, -1, .2)))
        for t, dx in ((.42, .0), (.68, .03)):
            p = catmull(pts, 12)[int(t * 36)]
            bola(p + V((dx * nudo_lado, -.03, 0)), (.033, .012, .033), dots, padre, n=14, m=8)


# ---------------------------------------------------------------- extras
def extra_parche(padre, sup, lado, color='#231a20', x=.275, z=.075):
    """Parche de cuero abombado con pespunte y correa alrededor de la cabeza."""
    s = lado
    c = sup.frente(s * x, z)
    c = V((s * x, c.y - .085, z))

    def contorno(t, k=1.):
        ct, st = math.cos(t), math.sin(t)
        px = .185 * math.copysign(abs(ct) ** .8, ct)
        pz = (.17 if st > 0 else .21) * math.copysign(abs(st) ** .9, st)
        return px * k, pz * k

    def f(u, v):
        px, pz = contorno(u * 2 * PI, max(v, .01))
        return c + V((px, -.045 * (1 - v * v) + .025 * px * s / .185 * .6, pz))

    m = cuero(color)
    grosor(malla(*rejilla(48, 8, f, cerrar_u=True), m, padre), .03)
    aro = [f(i / 48, 1) for i in range(49)]
    tubo(aro, .018, m, padre, n=8, paso=0)
    costura([f(i / 40, .76) + V((0, -.016, 0)) for i in range(41)], '#c9a27a', padre, r=.006)
    # correa: plano inclinado que pasa por el parche
    for a, b in (((-.16, .10), (-.93, .02, .34)), ((.16, .08), (.99, .05, .06))):
        ini = c + V((s * a[0] * (-1), 0, a[1])) if False else c + V((a[0], .02, a[1]))
        d0 = ini.normalized()
        d1 = V(b).normalized() if s > 0 else V((b[0], b[1], b[2])).normalized()
        pts = [ini] + arco(sup, d0, d1, (.02, .022), 8)[1:]
        tubo(pts, .032, m, padre, n=10, aplana=.35, fuera=lambda p: p.normalized())


def extra_pendiente(padre, pos, r=.075, rot=(0, 0, .5)):
    R = Matrix.Rotation(rot[2], 3, 'Z')
    aro = [V(pos) + R @ V((math.cos(t) * r, 0, math.sin(t) * r - r)) for t in np.linspace(0, 2 * PI, 33)]
    tubo(aro, .019, oro(), padre, n=10, paso=0)


# ---------------------------------------------------------------- manos y brazos
def mano(padre, piel, muneca, dedos, palma, lado, gesto='abierta', t=1.):
    """Mano con palma, cuatro dedos y pulgar fundidos. dedos/palma = direcciones."""
    w = V(muneca)
    u = V(dedos).normalized()
    n = V(palma)
    n = (n - u * n.dot(u)).normalized()
    s = n.cross(u) * lado  # lado del pulgar
    P = lambda a, b, c: w + (s * a + u * b + n * c) * t
    partes = [elipsoide(P(0, .085, 0), (.092 * t, .052 * t, .088 * t),
                        Matrix((s, n, u)).transposed()),
              tubo_datos([P(0, -.03, 0), P(0, .06, 0)], .056 * t, n=14)]
    for i, (x, largo) in enumerate(((.066, .105), (.022, .125), (-.022, .118), (-.064, .092))):
        if gesto == 'abierta':
            ab = x * .55
            pts = [P(x * .9, .12, 0), P(x + ab * .5, .12 + largo * .55, .008), P(x + ab, .12 + largo, .018)]
        elif gesto == 'relajada':
            pts = [P(x * .9, .12, 0), P(x, .12 + largo * .65, .03), P(x, .12 + largo * .8, .085)]
        else:  # puño
            pts = [P(x, .11, -.005), P(x, .185, .025), P(x, .145, .09), P(x, .09, .075)]
        partes.append(tubo_datos(pts, [.027 * t, .027 * t, .0235 * t], n=12))
    if gesto == 'abierta':
        pul = [P(.05, .045, .01), P(.125, .09, .022), P(.152, .15, .035)]
    elif gesto == 'pulgar':
        pul = [P(.06, .06, .01), P(.13, .095, .03), P(.215, .11, .035)]
    elif gesto == 'puño':
        pul = [P(.06, .05, .02), P(.085, .12, .075), P(.035, .15, .11)]
    else:
        pul = [P(.055, .045, .01), P(.11, .10, .04), P(.095, .155, .075)]
    partes.append(tubo_datos(pul, [.038 * t, .031 * t, .028 * t], n=12))
    return fundir(partes, .0075, material('mano', piel, .46, sss=.035, relieve=.0015), padre, suavizar=3,
                  factor=.5)


# ---------------------------------------------------------------- ropa: reina
def vestido(padre, color, ribete='#fff3e6', cinta='#ffcf3f'):
    """Vestido con vuelo: falda de pliegues, cuerpo, fajín con lazo y pespuntes."""
    raso = material('raso', color, .42, brillo=.45, relieve=.004, escala=70, variacion=.05)
    claro = tela(ribete, brillo=.3)
    perfil = [(.07, .555), (.13, .545), (.24, .485), (.36, .39), (.48, .30), (.58, .25), (.66, .228)]
    NP = 11

    def radio(z):
        for (za, ra), (zb, rb) in zip(perfil, perfil[1:]):
            if z <= zb:
                return ra + (rb - ra) * (z - za) / (zb - za)
        return perfil[-1][1]

    def falda(a, z, sep=0.):
        bajo = max(0, (.66 - z) / .59)
        pl = math.cos(a * NP + 1.3)
        pl = math.copysign(abs(pl) ** .7, pl)
        r = radio(z) * (1 + .13 * bajo ** 1.1 * pl + .02 * bajo * math.sin(a * 5)) + sep
        return V((r * math.cos(a), r * math.sin(a) * .93, z + .022 * bajo ** 3 * math.cos(a * NP + 1.3)))

    grosor(malla(*rejilla(220, 30, lambda u, v: falda(u * 2 * PI, .07 + .59 * v), cerrar_u=True), raso, padre),
           .022, False)
    # sobrefalda abierta por delante con panel claro
    a0 = -PI / 2

    def panel(u, v):
        z = .095 + .56 * v
        media = .50 - .36 * v
        return falda(a0 - media + 2 * media * u, z, .017)

    grosor(malla(*rejilla(60, 24, panel), claro, padre), .012, False)
    o = oro()
    for u in (0, 1):
        tubo([panel(u, j / 20) for j in range(21)], .019, o, padre, n=8, paso=0)
    for i, v in enumerate((.18, .48, .78)):
        bola(panel(.5, v) + V((0, -.02, 0)), .024, o, padre, n=12, m=8)
    # bajo: cordón dorado, volante de encaje y pespunte
    tubo([falda(i / 220 * 2 * PI, .075, .01) for i in range(221)], .026, o, padre, n=10, paso=0)

    def encaje(u, v):
        a = u * 2 * PI
        ond = abs(math.sin(a * 22))
        z = .07 - .03 - .028 * ond
        p = falda(a, .075, .012)
        q = falda(a, .075, .028)
        return V((p.x + (q.x - p.x) * v, p.y + (q.y - p.y) * v, .075 + (z - .02) * v + .0 * v))

    grosor(malla(*rejilla(400, 3, encaje, cerrar_u=True), claro, padre), .012, False)
    costura([falda(i / 200 * 2 * PI, .15, .022) for i in range(201)], cinta, padre)
    for i in range(NP):  # flores doradas en cada pliegue saliente
        a = (2 * PI * i - 1.3) / NP
        if abs(math.atan2(math.sin(a - a0), math.cos(a - a0))) < .55:
            continue
        p = falda(a, .23, .022)
        d = V((p.x, p.y, 0)).normalized()
        gema(padre, p, d, '#ff9ec0', (.022, .022))

    # cuerpo
    def cuerpo(a, z, sep=0.):
        r = .228 + .045 * math.sin(max(0, min(1, (z - .62) / .36)) * PI * .75) + sep
        if z > .94:
            r *= 1 - (z - .94) * 2.2
        return V((r * math.cos(a), r * math.sin(a) * .86, z))

    malla(*rejilla(72, 16, lambda u, v: cuerpo(u * 2 * PI, .63 + .42 * v), cerrar_u=True), raso, padre)
    for s in (1, -1):
        costura([cuerpo(a0 + s * (.42 - .14 * t), .66 + .24 * t, .007) for t in np.linspace(0, 1, 8)], cinta, padre)
    for z in (.74, .82):
        bola(cuerpo(a0, z, .012), .025, o, padre, n=12, m=8)
    faj = tela(cinta, rug=.4)
    tubo([cuerpo(i / 72 * 2 * PI, .655, .022) for i in range(73)], .042, faj, padre, n=12, aplana=.55, paso=0,
         fuera=lambda p: V((p.x, p.y, 0)).normalized())
    lazo(padre, cuerpo(a0 + .02, .65, .10), cinta, .13)


def armino(padre, z=.915, r=.31):
    """Cuello de armiño: piel blanca mullida con colitas negras y broche."""
    rnd = random.Random(11)

    def centro(a):
        frente = max(0, -math.sin(a))
        return V((r * math.cos(a), r * math.sin(a) * .9, z - .07 * frente ** 3))

    partes = [tubo_datos([centro(a) for a in np.linspace(0, 2 * PI, 49)], .083, n=20, paso=0)]
    for i in range(210):  # borlas que rompen el contorno
        a = rnd.random() * 2 * PI
        b = rnd.random() * 2 * PI
        d = V((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)))
        partes.append(elipsoide(centro(a) + d * .075, (.028,) * 3, n=8, m=6))

    def mullido(co):
        for i, p in enumerate(co):
            q = V(p)
            n = noise.noise(q * 38)
            d = (q - centro(math.atan2(q.y / .9, q.x))).normalized()
            co[i] = q + d * n * .017
        return co

    fundir(partes, .011, material('armino', '#fbf6ee', .9, brillo=.6, relieve=.012, escala=90), padre,
           suavizar=1, esculpir=mullido)
    negro = material('colita', '#231c22', .7, brillo=.4)
    for k in range(11):
        a = -PI / 2 + (k - 5) * .42 + (.2 if k % 2 else -.02) * 0
        c = centro(a)
        d = V((math.cos(a), math.sin(a), 0))
        up = .03 if k % 2 else -.012
        p = c + d * .092 + V((0, 0, up))
        tubo([p + V((0, 0, .028)), p + d * .008, p + V((0, 0, -.038))], [.008, .022, .003], negro, padre, n=8)
    gema(padre, centro(-PI / 2) + V((0, -.115, -.005)), V((0, -1, .1)).normalized(), '#e8123c', (.05, .058))


def zapato(padre, pos, color, giro=0.):
    g = vacio('zapato', padre, pos, (0, 0, giro))
    fundir([elipsoide((0, -.04, .075), (.11, .17, .075)), elipsoide((0, .05, .09), (.095, .1, .085))], .01,
           material('charol', color, .18, barniz=.7), g, suavizar=4)
    bola((0, -.035, .022), (.115, .175, .025), cuero('#5b2a2a'), g)
    bola((0, -.205, .09), .024, oro(), g, n=12, m=8)


def manga_globo(padre, hombro, color, dobla):
    """Manga abullonada con pliegues radiales y puño."""
    h = V(hombro)
    eje = V(dobla).normalized()
    q = V((0, 0, 1)).rotation_difference(eje).to_matrix()

    def f(u, v):
        a = u * 2 * PI
        f_ = -PI / 2 + PI * v
        pl = 1 + .09 * abs(math.sin(a * 6)) * math.cos(f_) ** .5 * (abs(math.sin(f_)) + .25)
        r = .14 * max(0, math.cos(f_)) ** .75 * pl
        r = max(r, .06 if v > .5 else 0)
        return h + q @ V((r * math.cos(a), r * math.sin(a), .03 + .12 * math.sin(f_)))

    malla(*rejilla(72, 20, f, cerrar_u=True), material('raso', color, .42, brillo=.45, relieve=.004, escala=70,
                                                       variacion=.05), padre)
    aro = [h + q @ V((.085 * math.cos(t), .085 * math.sin(t), .145)) for t in np.linspace(0, 2 * PI, 33)]
    tubo(aro, .028, oro(), padre, n=10, paso=0)


# ---------------------------------------------------------------- ropa: pirata
def camiseta_rayas(padre, color='#f7f1e4', raya='#1d6fa8'):
    m = tela(color, rayas=(raya, .105, .5, .2))

    def torso(a, z, sep=0.):
        r = interp([.255, .255, .28, .305, .30, .20], max(0, min(1, (z - .48) / .54))) + sep
        r *= 1 + .012 * math.sin(a * 5 + z * 30) * math.exp(-((z - .6) / .07) ** 2)
        return V((r * math.cos(a), r * math.sin(a) * .83, z))

    malla(*rejilla(96, 30, lambda u, v: torso(u * 2 * PI, .48 + .54 * v), cerrar_u=True), m, padre)
    tubo([torso(i / 48 * 2 * PI, .985, .01) for i in range(49)], .024, tela(raya), padre, n=8, paso=0)
    return torso, m


def chaleco(padre, torso, color='#5a3a2a', vivo='#e0b45a'):
    """Chaleco abierto: dos paños con grosor, ribete, pespunte, bolsillos y botones."""
    m = cuero(color)
    a0 = -PI / 2

    def abre(z):
        return .30 + .55 * max(0, (z - .6) / .4) ** 1.6 + .16 * max(0, (.6 - z) / .1)

    def pano(u, v):
        z = .515 + .47 * v
        ab = abre(z)
        a = a0 + ab + (2 * PI - 2 * ab) * u
        faldon = .03 * max(0, (.62 - z) / .1) ** 2
        return torso(a, z, .038 + faldon)

    grosor(malla(*rejilla(96, 24, pano), m, padre), .024)
    borde = [pano(0, j / 24) for j in range(25)]
    borde2 = [pano(1, j / 24) for j in range(25)]
    bajo = [pano(i / 60, 0) for i in range(61)]
    v_ = material('vivo', vivo, .45, relieve=.003, escala=90)
    for c in (borde, borde2, bajo):
        tubo(c, .016, v_, padre, n=8, paso=0)
    fuera = lambda p: p + V((p.x, p.y, 0)).normalized() * .017
    costura([fuera(pano(.035, j / 20)) for j in range(21)], '#f1d9a0', padre)
    costura([fuera(pano(.965, j / 20)) for j in range(21)], '#f1d9a0', padre)
    costura([fuera(pano(i / 60, .1)) for i in range(2, 59)], '#f1d9a0', padre)
    for s in (1, -1):  # bolsillos
        pts = [torso(a0 + s * a, .68, .056) for a in np.linspace(.5, 1.0, 8)]
        tubo(pts, .02, m, padre, n=8, paso=0)
        costura([fuera(p) + V((0, 0, -.03)) for p in pts], '#f1d9a0', padre)
    for z in (.62, .72, .82):
        p = pano(1, (z - .515) / .47)
        p = p + V((-.045, -.012, 0))
        bola(p, (.027, .018, .027), oro(), padre, n=12, m=8)
    return m


def cinturon(padre, torso, z=.535, color='#2c1c18'):
    m = cuero(color)
    n_ = lambda p: V((p.x, p.y, 0)).normalized()
    aro = [torso(i / 72 * 2 * PI, z, .06) for i in range(73)]
    tubo(aro, .062, m, padre, n=16, aplana=.35, paso=0, fuera=n_)
    for dz in (-.038, .038):
        costura([torso(i / 72 * 2 * PI, z + dz, .087) for i in range(73)], '#c99a62', padre, r=.005)
    p = torso(-PI / 2, z, .095)
    marco = [p + V((x, 0, zz)) for x, zz in ((-.095, -.062), (-.105, 0), (-.095, .062), (0, .072), (.095, .062),
                                             (.105, 0), (.095, -.062), (0, -.072), (-.095, -.062))]
    tubo(marco, .022, oro(), padre, n=10, paso=5)
    tubo([p + V((0, -.012, .068)), p + V((.008, -.025, 0)), p + V((.0, -.012, -.04))], .013, oro(), padre, n=8)


def pantalon(padre, color='#37415f'):
    m = tela(color)
    bola((0, 0, .50), (.255, .212, .15), m, padre)
    for s in (1, -1):
        tubo([(s * .11, 0, .50), (s * .16, -.005, .36), (s * .175, -.01, .26)], [.13, .115, .105], m, padre,
             n=32, pliegues=((.09, .8, .18, 45),))
        costura([V((s * .16 + s * .02, -.13, .44)), V((s * .19, -.118, .34)), V((s * .19, -.115, .29))], '#8c98c0',
                padre, r=.005)


def bota(padre, pos, color='#4a2a1c', giro=0.):
    """Bota de caña con vuelta doblada, suela, tacón y hebilla."""
    g = vacio('bota', padre, pos, (0, 0, giro))
    m = cuero(color)
    fundir([elipsoide((0, -.075, .085), (.125, .18, .085)), elipsoide((0, .02, .10), (.12, .12, .10)),
            tubo_datos([(0, .01, .10), (0, .01, .30)], .112, n=20)], .011, m, g, suavizar=5)
    suela = cuero('#22150f')
    bola((0, -.055, .027), (.138, .20, .032), suela, g)
    vuelta = cuero(mezcla(color, '#d9a066', .38))

    def v_(u, v):
        a = u * 2 * PI
        z = .325 - .105 * v - .02 * max(0, -math.sin(a)) * v
        r = .122 + .043 * v + .004 * math.sin(a * 3)
        return V((r * math.cos(a), .01 + r * math.sin(a), z))

    grosor(malla(*rejilla(48, 5, v_, cerrar_u=True), vuelta, g), .022)
    costura([v_(i / 48, .75) + V((math.cos(i / 48 * 2 * PI), math.sin(i / 48 * 2 * PI), 0)) * .014
             for i in range(49)], '#f1d9a0', g, r=.005)
    tubo([(-.11, -.07, .13), (0, -.175, .16), (.11, -.07, .13)], .018, suela, g, n=8)
    marco = [V((x, -.185, .155 + z)) for x, z in ((-.035, -.028), (-.035, .028), (.035, .028), (.035, -.028),
                                                  (-.035, -.028))]
    tubo(marco, .01, oro(), g, n=8, paso=0)


# ---------------------------------------------------------------- personajes
def reina(padre=None, piel='#f6bd9e', pelo='#7a3618', color='#e8285f', iris='#3f7fd0', cinta='#ffcf3f'):
    g = vacio('reina', padre)
    g.location.z = .15  # el vuelo de la falda baja en pantalla: se sube para que apoye como los demás
    # cuerpo
    vestido(g, color, cinta=cinta)
    armino(g)
    for s in (1, -1):
        zapato(g, (s * .18, -.43, -.01), color, s * .22)
    # brazo que saluda (a la derecha de la imagen) y brazo que recoge la falda
    piel_b = material('mano', piel, .46, sss=.035, relieve=.0015)
    manga_globo(g, (.30, -.02, .82), color, (1, -.15, -.15))
    tubo([(.38, -.04, .80), (.60, -.12, .76), (.76, -.20, .92), (.85, -.26, 1.08)], [.083, .08, .07, .058],
         piel_b, g, n=16)
    tubo([(.80, -.23, 1.00), (.835, -.25, 1.055)], .072, oro(), g, n=16)
    mano(g, piel, (.85, -.262, 1.08), (.22, -.06, 1), (-.08, -1, .05), 1, 'abierta', 1.3)
    manga_globo(g, (-.30, -.02, .82), color, (-1, -.15, -.6))
    tubo([(-.36, -.05, .77), (-.51, -.13, .65), (-.52, -.23, .55), (-.47, -.30, .50)], [.083, .078, .065, .056],
         piel_b, g, n=16)
    tubo([(-.51, -.25, .535), (-.485, -.285, .51)], .069, oro(), g, n=16)
    mano(g, piel, (-.47, -.30, .50), (.5, -.35, -.75), (1, .45, 0), -1, 'relajada', 1.18)
    # cabeza
    h = vacio('cabeza_r', g, (0, -.02, 1.66), (0, math.radians(-4), 0))
    _, sup = cabeza(h, piel, nariz=(.085, .095, .075), mandibula=.15, menton=.035)
    for s in (1, -1):
        oreja(h, piel, s)
        ojo(h, sup, s, iris, piel, x=.268, z=.05, parpado=.80, pestanas=True)
        ceja(h, sup, [(s * .16, .35), (s * .25, .40), (s * .34, .40), (s * .43, .355)], pelo, .018)
        extra_pendiente(h, (s * .79, -.01, -.19), .045, (0, 0, s * .7))
        bola((s * .795, -.03, -.31), .038, material('perla', '#fff4ec', .16, barniz=.8, sss=.02), h)
    boca(h, sup, z0=-.275, ancho=.155, hondo=.125, curva=.055, labio='#d8405e', gordo=.02)
    pelo_mono(h, sup, pelo, '#ff4f86')
    gorro_corona(h, loc=(.02, .03, .70), rot=(-.08, .09, 0))
    return g


def pirata(padre=None, piel='#e6ad7c', pelo='#33211c', panuelo='#e32b2b', iris='#3e9a63', chaqueta='#6b3d28'):
    g = vacio('pirata', padre)
    pantalon(g)
    for s in (1, -1):
        bota(g, (s * .205, -.015, 0), giro=s * .28)
    torso, camisa = camiseta_rayas(g)
    chaleco(g, torso, chaqueta)
    cinturon(g, torso)
    piel_b = material('mano', piel, .46, sss=.035, relieve=.0015)
    for s, brazo, gesto in ((-1, [(-.27, .0, .88), (-.57, .02, .83), (-.79, -.02, .66), (-.61, -.10, .57),
                                  (-.44, -.17, .53)], 'puño'),
                            (1, [(.27, .0, .88), (.52, -.04, .77), (.66, -.13, .66), (.79, -.25, .73),
                                 (.86, -.33, .84)], 'pulgar')):
        # manga a rayas hasta el codo y antebrazo al aire
        tubo(brazo[:3], [.125, .108, .102], camisa, g, n=28, pliegues=((.07, .85, .16, 60),))
        tubo([brazo[2], brazo[3], brazo[4]], [.09, .083, .062], piel_b, g, n=18)
        d = (V(brazo[3]) - V(brazo[1])).normalized()
        q = V(brazo[2])
        tubo([q - d * .035, q + d * .03], .115, tela('#f7f1e4'), g, n=20)
        d2 = (V(brazo[4]) - V(brazo[3])).normalized()
        w = V(brazo[4])
        tubo([w - d2 * .07, w - d2 * .005], .078, cuero('#2c1c18'), g, n=16)
        tubo([w - d2 * .04, w - d2 * .03], .086, oro(), g, n=16)
        if gesto == 'puño':
            mano(g, piel, brazo[4], (.9, -.35, -.25), (.2, .25, -1), -1 * -1, 'puño', 1.35)
        else:
            mano(g, piel, brazo[4], (.05, -.65, .55), (-1, -.1, 0), 1, 'pulgar', 1.45)
    h = vacio('cabeza_p', g, (0, -.02, 1.71), (0, math.radians(3.5), 0))
    _, sup = cabeza(h, piel, rubor='#e8604a', nariz=(.115, .135, .105), mandibula=.07, menton=.05)
    for s in (1, -1):
        oreja(h, piel, s)
    ojo(h, sup, -1, iris, piel, x=.265, z=.065, parpado=.66, inclina=.2, mirada=(.012, -.01))
    ceja(h, sup, [(-.12, .285), (-.23, .345), (-.35, .38), (-.46, .35)], pelo, .042)
    ceja(h, sup, [(.12, .33), (.23, .40), (.35, .425), (.45, .385)], pelo, .043)
    extra_parche(h, sup, 1)
    boca(h, sup, x0=.015, z0=-.285, ancho=.18, hondo=.115, curva=.045, ladeo=.035, labio='#b9524c',
         diente_oro=True, gordo=.017)
    barba(h, sup, pelo)
    m = mat_pelo(pelo)
    rnd = random.Random(5)
    for s in (1, -1):  # melena corta que asoma por detrás del pañuelo
        for i, (y, z) in enumerate(((.35, .2), (.6, .16), (.85, .16))):
            ini = (s * (1 - y * .6), y, z + .05)
            fin = (s * (1.0 - y * .55), y * 1.02, -.34 - rnd.random() * .1)
            pts = arco(sup, ini, fin, (.02, .07), 6)
            pts[-1] += V((s * .06, 0, -.02))
            mecha(h, pts, .10, m)
    for i in range(7):  # nuca
        a = .25 + i * (PI - .5) / 6
        mecha(h, arco(sup, (math.cos(a) * .5, math.sin(a), .25), (math.cos(a) * .75, math.sin(a), -.42),
                      (.02, .08), 6), .12, m)
    gorro_panuelo(h, sup, panuelo)
    extra_pendiente(h, (-.80, -.01, -.17), .085, (0, 0, -.6))
    return g


def barba(padre, sup, color):
    """Barba: volumen redondo fundido, mechones rizados encima, patillas y bigote."""
    m = mat_pelo(color)
    rnd = random.Random(21)
    partes = [elipsoide((0, -.42, -.66), (.36, .24, .19))]
    for s in (1, -1):
        for x, y, z, r in ((.24, -.44, -.60, .17), (.42, -.36, -.49, .15), (.54, -.27, -.36, .12),
                           (.62, -.19, -.22, .085)):
            partes.append(elipsoide((s * x, y, z), (r, r * .9, r)))
    vol = fundir(partes, .016, m, padre, suavizar=10, nombre='barba')
    sb = Sup(vol)
    centro = V((0, -.08, -.30))

    def sobre(x, z, sep):  # punto de la superficie visto desde delante, desplazado hacia fuera
        d = (V((x, -.62, z)) - centro).normalized()
        h = sb.bvh.ray_cast(centro + d * 3, -d)[0]
        if h is None:
            h = sup.frente(x, z)
        return h + d * sep

    # filas de mechones cortos con la punta rizada, de abajo arriba
    filas = ((-.66, .15, 7, .074), (-.57, .38, 8, .072), (-.48, .52, 10, .066))
    for z0, medio, n, w in filas:
        for i in range(n):
            x = -medio - .06 + 2 * (medio + .06) * i / (n - 1) + rnd.uniform(-.015, .015)
            z = z0 + .36 * (abs(x) / .62) ** 2.4 + rnd.uniform(-.015, .015)
            giro = (1 if x > 0 else -1) * rnd.uniform(.03, .06)
            pts = [sobre(x * .93, z + .09, 0), sobre(x, z, .022), sobre(x * 1.02, z - .09, .02),
                   sobre(x * 1.02 + giro, z - .14, .035), sobre(x * 1.02 + giro * 1.5, z - .11, .065)]
            mecha(padre, pts, w, m, fino=.65, surcos=7, prof=.42, radios=[w * .5, w, w * .85, w * .5, w * .06])
    for s in (1, -1):  # patillas
        for k, dx in enumerate((0, .08)):
            d = lambda a, z: V((math.sin(a) * math.sqrt(1 - z * z), -math.cos(a) * math.sqrt(1 - z * z), z))
            mecha(padre, arco(sup, d(s * (1.42 - dx), .12), d(s * (1.26 - dx), -.40), (.015, .05), 6), .07, m)
    for s in (1, -1):  # bigote
        for dz, w, k in ((0, .056, 1.), (.022, .034, .85)):
            pts = [sup.frente(s * .012, -.185 + dz, .04), sup.frente(s * .10, -.19 + dz, .065),
                   sup.frente(s * .21, -.25 + dz, .07), sup.frente(s * .30 * k, -.275 + dz, .095)]
            pts += [pts[-1] + V((s * .075 * k, 0, .025)), pts[-1] + V((s * .085 * k, -.005, .095)),
                    pts[-1] + V((s * .038 * k, -.01, .11))]
            mecha(padre, pts, w, m, fino=.7, surcos=6, prof=.3,
                  radios=[w * .7, w, w * .85, w * .55, w * .3, w * .06])


PERSONAJES = {'reina': reina, 'pirata': pirata}


# ---------------------------------------------------------------- estudio y render
def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def estudio(ancho=760, muestras=96):
    """Misma cámara que estudio() de pers.js: 380x460, 7,6°, elevación 0,34 rad, fondo transparente."""
    sc = bpy.context.scene
    E = .34
    cam = bpy.data.cameras.new('cam')
    cam.sensor_fit = 'VERTICAL'
    cam.angle_y = math.radians(7.6)
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    co.location = (1.5, -math.cos(E) * 30, math.sin(E) * 30 + 1.45)
    co.rotation_euler = (V((0, 0, 1.45)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co

    def sol(desde, color, fuerza, ang):
        l = bpy.data.lights.new('sol', 'SUN')
        l.color = lineal(color)[:3]
        l.energy = fuerza
        l.angle = math.radians(ang)
        o = bpy.data.objects.new('sol', l)
        sc.collection.objects.link(o)
        o.rotation_euler = (-V(desde)).to_track_quat('-Z', 'Y').to_euler()

    sol((-6, -9, 8), '#ffeccf', 2.9, 22)      # clave cálida
    sol((8, -6, 2), '#c4e2ff', .6, 40)        # relleno de cielo
    sol((5, 5, 6), '#fff0d8', 3.0, 12)        # contraluz de borde
    sol((-7, 4, 2), '#bfe0ff', 1.2, 20)
    w = bpy.data.worlds.new('mundo')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = -1
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    rampa = nt.nodes.new('ShaderNodeValToRGB')
    e = rampa.color_ramp.elements
    e[0].position, e[0].color = .2, lineal('#b98a66')
    e[1].position, e[1].color = .85, lineal('#e4f2ff')
    e.new(.52).color = lineal('#f3e3d6')
    nt.links.new(mr.outputs[0], rampa.inputs[0])
    bg = nt.nodes['Background']
    nt.links.new(rampa.outputs[0], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = .62

    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = muestras
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.max_bounces = 6
    sc.render.film_transparent = True
    sc.render.resolution_x = ancho
    sc.render.resolution_y = round(ancho * 460 / 380)
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'


def render(ruta, borde=None):
    sc = bpy.context.scene
    sc.render.use_border = sc.render.use_crop_to_border = bool(borde)
    if borde:  # (xmin, ymin, xmax, ymax) en fracción, y desde abajo
        sc.render.border_min_x, sc.render.border_min_y, sc.render.border_max_x, sc.render.border_max_y = borde
    sc.render.filepath = ruta
    bpy.ops.render.render(write_still=True)


def foto(nombre, ruta, ancho=760, muestras=96, giro=.2, borde=None):
    limpiar()
    p = PERSONAJES[nombre]()
    p.rotation_euler.z = giro
    estudio(ancho, muestras)
    render(ruta, borde)


# ---------------------------------------------------------------- composición sobre fondo
def _leer(ruta):
    im = bpy.data.images.load(ruta)
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1].copy()  # origen arriba


def _reducir(a, f):
    """Reescalado con media de área (alfa premultiplicado)."""
    h, w = a.shape[:2]
    nh, nw = round(h * f), round(w * f)
    p = a.copy()
    p[..., :3] *= p[..., 3:]
    for eje, n in ((0, nh), (1, nw)):
        m = p.shape[eje]
        ac = np.concatenate([np.zeros_like(p.take([0], eje)), np.cumsum(p, axis=eje, dtype=np.float64)], axis=eje)
        x = np.linspace(0, m, n + 1)
        i = np.minimum(x.astype(int), m - 1)
        fr = (x - i).reshape([-1 if k == eje else 1 for k in range(3)])
        v = ac.take(i, eje) + p.take(i, eje) * fr
        p = (np.diff(v, axis=eje) / (m / n)).astype(np.float32)
    p[..., :3] /= np.maximum(p[..., 3:], 1e-5)
    return p


def _pegar(lienzo, img, x, y):
    h, w = img.shape[:2]
    z = lienzo[y:y + h, x:x + w]
    al = img[:z.shape[0], :z.shape[1], 3:]
    z[..., :3] = img[:z.shape[0], :z.shape[1], :3] * al + z[..., :3] * (1 - al)


def juntos(rutas, salida):
    imgs = [_leer(r) for r in rutas]
    W, H = 1520, 1120
    lienzo = np.ones((H, W, 4), np.float32)
    lienzo[..., :3] = [0x8f / 255, 0xd8 / 255, 0xe8 / 255]
    for i, a in enumerate(imgs):
        _pegar(lienzo, a, i * 760, 0)
        filas = np.where(a[..., 3].max(axis=1) > .5)[0]
        chico = _reducir(a, 120 / (filas[-1] - filas[0] + 1))  # figura de 120 px de alto
        _pegar(lienzo, chico, 600 + i * 190, 925)
    im = bpy.data.images.new('juntos', W, H, alpha=True)
    im.pixels.foreach_set(lienzo[::-1].astype(np.float32).ravel())
    im.filepath_raw = salida
    im.file_format = 'PNG'
    im.save()


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')] or ['reina', 'pirata', 'juntos']
    previa = '--previa' in sys.argv
    os.makedirs(SALIDA, exist_ok=True)
    pref = f'{SALIDA}/personajes-' + ('previa-' if previa else '')
    for nombre in args:
        if nombre in PERSONAJES:
            foto(nombre, pref + nombre + '.png', 456 if previa else 760, 20 if previa else 96)
    if 'juntos' in args and not previa:
        juntos([pref + 'reina.png', pref + 'pirata.png'], pref + 'juntos.png')
