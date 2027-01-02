"""Árboles, matas, flores, hierba, bancales y valla. colocar_vegetacion() -> vacío padre.
Cada función (naranjo, cipres, palmera, mata, bancal, valla) devuelve un vacío colocable (x,y,z three, ry, s)."""
import math, random
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix
from comun import *
from terreno import (altura, es_cesped, sdf, COSTA, NORMAL, PLAYA, HUERTAS, dist_linea, sitio, PLANOS, dentro)

rnd = random.Random(101)
_c = {}
def cache(k, fn):
    # las mallas viven en la escena actual: la clave incluye el material de control
    if k not in _c or _c[k].name not in bpy.data.meshes or bpy.data.meshes[_c[k].name] != _c[k]:
        _c[k] = fn()
    return _c[k]

def hoja_mat(nombre, color):
    return material(nombre, color, .55, variacion=.16, ruido=.08, escala=6)

# ---------- mallas compartidas ----------
def _hoja(V, F, base, d, largo, ancho, pliegue=.25):
    """Añade una hoja puntiaguda doblada por el nervio."""
    d = d.normalized()
    l = d.orthogonal().normalized()
    if abs(d.z) < .95: l = d.cross(Vector((0, 0, 1))).normalized()
    up = l.cross(d).normalized()
    if up.z < 0: up = -up
    n = len(V)
    pts = [base, base + d * largo * .4 + l * ancho + up * ancho * pliegue, base + d * largo,
           base + d * largo * .4 - l * ancho + up * ancho * pliegue, base + d * largo * .45]
    V.extend(pts)
    F.extend([(n, n + 1, n + 4), (n + 4, n + 1, n + 2), (n, n + 4, n + 3), (n + 4, n + 2, n + 3)])

def racimo(mat, n=28, r=.22, largo=.2, ancho=.065, sem=0, nombre='racimo'):
    """Ramillete de hojas alrededor de un punto, abiertas hacia arriba y afuera."""
    def f():
        g = random.Random(sem); V, F = [], []
        for i in range(n):
            u = g.uniform(-.35, 1); a = g.uniform(0, 6.283)
            d = Vector((math.cos(a) * math.sqrt(1 - u * u), math.sin(a) * math.sqrt(1 - u * u), u))
            base = d * r * g.uniform(.35, .85)
            hd = d.cross(Vector((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1, 1)))).normalized() * .8 + d * .35
            _hoja(V, F, base, hd, largo * g.uniform(.8, 1.2), ancho * g.uniform(.8, 1.2))
        return de_datos(nombre, V, F, mat, suave=False)
    return cache((nombre, mat.name, n, r, largo, ancho, sem), f)

def copa(g, centro, radios, mats, n, tam=1.0, sem=0, largo=.2, ancho=.07):
    """Racimos repartidos por la superficie de un elipsoide."""
    rs = [racimo(m, 30, .22, largo, ancho, sem + k) for k, m in enumerate(mats)]
    c = Vector(centro)
    for i in range(n):
        u = 1 - (i + .5) / n * 1.75; a = i * 2.39996
        d = Vector((math.cos(a) * math.sqrt(max(0, 1 - u * u)), math.sin(a) * math.sqrt(max(0, 1 - u * u)), u))
        p = c + Vector((d.x * radios[0], d.y * radios[1], d.z * radios[2])) * rnd.uniform(.82, 1.02)
        k = min(len(rs) - 1, int(max(0, (u + .4) / 1.4) * len(rs)))
        obj('hojas', rs[k], padre=g, loc=p, rot=(rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), rnd.uniform(0, 6)), esc=tam * rnd.uniform(.85, 1.2))

def _tronco(g, pts, radios, mat, n=10):
    V, F = [], []
    for p, r in zip(pts, radios):
        for i in range(n):
            a = i / n * 6.283
            V.append(Vector(p) + Vector((math.cos(a) * r, math.sin(a) * r, 0)))
    for k in range(len(pts) - 1):
        for i in range(n):
            j = (i + 1) % n
            F.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    F.append(tuple(range((len(pts) - 1) * n, len(pts) * n)))
    return obj('tronco', de_datos('tronco', V, F, mat), padre=g)

# ---------- árboles ----------
def naranjo(x, y, z, ry=0, s=1, padre=None):
    g = grupo('naranjo', x, y, z, ry, s, padre)
    corteza = material('corteza', '#8a5a36', .9, ruido=.2, escala=9, relieve=.9, escala_relieve=14)
    _tronco(g, [(0, 0, -.05), (0, 0, .15), (.03, 0, .55), (0, .02, 1.0)], [.26, .17, .13, .11], corteza)
    for a in range(3):
        an = a * 2.1 + .5
        _tronco(g, [(0, 0, .7), (math.cos(an) * .25, math.sin(an) * .25, 1.15), (math.cos(an) * .45, math.sin(an) * .45, 1.45)], [.09, .06, .04], corteza, 7)
    bola(g, (0, 0, 1.6), .62, material('copa_dentro', '#2c7430', .8), esc=(1, 1, .88))
    mats = [hoja_mat('hoja_nar%d' % k, c) for k, c in enumerate(('#2f8a34', '#45a83a', '#6cc43f'))]
    copa(g, (0, 0, 1.62), (.78, .78, .68), mats, 56, 1.0, 3)
    naranja = material('naranja', '#ff8a10', .4, brillo=.3, variacion=.08, emision='#ff6a00', fuerza=.08, relieve=.15, escala_relieve=40)
    rabo = material('rabo', '#4c7a28', .7)
    for i in range(17):
        u = .75 - i / 17 * 1.3; a = i * 2.39996 + 1
        c = math.sqrt(1 - u * u)
        p = Vector((math.cos(a) * c * .93, math.sin(a) * c * .93, 1.62 + u * .8))
        bola(g, p, .12, naranja)
        bola(g, p + Vector((0, 0, .118)), .028, rabo, sub=1)
    # alguna naranja caída
    for i in range(3):
        a = rnd.uniform(0, 6)
        bola(g, (math.cos(a) * .8, math.sin(a) * .8, .09), .1, naranja)
    return g

def cipres(x, y, z, ry=0, s=1, h=3, padre=None):
    g = grupo('cipres', x, y, z, ry, s, padre)
    corteza = material('corteza', '#8a5a36', .9, ruido=.2, escala=9, relieve=.9, escala_relieve=14)
    cil(g, (0, 0, .25), .13, .55, corteza, n=10)
    alto = h * .95
    bola(g, (0, 0, .35 + alto * .45), 1, material('cip_dentro', '#1e5c36', .85), esc=(.34, .34, alto * .46))
    mats = [hoja_mat('hoja_cip%d' % k, c) for k, c in enumerate(('#1f6b40', '#2c8448', '#46a052'))]
    rs = [racimo(m, 34, .16, .2, .045, 20 + k) for k, m in enumerate(mats)]
    n = int(26 * h)
    for i in range(n):
        u = (i + .5) / n; a = i * 2.39996
        r = .5 * math.sin(math.pi * min(1, u * .86 + .1)) ** .8 * (1 - u * .25)
        obj('hojas', rs[min(2, int(u * 3 + rnd.uniform(-.6, .6)) if u > .1 else 0)], padre=g,
            loc=(math.cos(a) * r * .8, math.sin(a) * r * .8, .45 + u * alto), rot=(0, 0, a), esc=(1 - u * .35,) * 2 + (1.3 * (1 - u * .25),))
    obj('punta', rs[2], padre=g, loc=(0, 0, .45 + alto), esc=(.45, .45, 1.3))
    return g

def _fronda(mat_h, mat_n):
    """Hoja de palma: nervio curvo con folíolos a los dos lados (apunta a +X)."""
    def f():
        g = random.Random(5); V, F = [], []
        L = 1.75
        def eje(t):
            return Vector((L * t, 0, .55 * math.sin(t * 2.2) - .75 * t * t))
        for i in range(22):
            t = .08 + i / 22 * .9
            p = eje(t); d = (eje(t + .02) - p).normalized()
            lg = .62 * math.sin(math.pi * min(1, t * .85 + .12)) + .08
            for s in (-1, 1):
                hd = d * .65 + Vector((0, s, -.28 + g.uniform(-.08, .08)))
                _hoja(V, F, p, hd, lg, .058, .35)
        # nervio
        n = len(V)
        for i in range(11):
            t = i / 10; p = eje(t); w = .035 * (1 - t) + .006
            V.extend([p + Vector((0, w, .012)), p + Vector((0, -w, .012))])
        for i in range(10):
            a = n + i * 2
            F.append((a, a + 1, a + 3, a + 2))
        return de_datos('fronda', V, F, mat_h, suave=False)
    return cache(('fronda', mat_h.name), f)

def palmera(x, y, z, ry=0, s=1, padre=None):
    g = grupo('palmera', x, y, z, ry, s, padre)
    tr = [material('palma_tr%d' % k, c, .9, relieve=.9, escala_relieve=18, ruido=.15, escala=8) for k, c in enumerate(('#b98553', '#9a6a40'))]
    px = lambda u: .55 * u * u
    n = 14
    for i in range(n):
        u = i / n
        r = .2 - .07 * u
        o = cil(g, (px(u), 0, .1 + u * 2.65), r * .86, .23, tr[i % 2], r2=r * 1.12, n=12, bisel=.03)
        o.rotation_euler = (0, math.atan(1.1 * u / 2.65), rnd.uniform(0, 1))
    copa_ = Vector((px(1), 0, 2.8))
    fr = [_fronda(hoja_mat('palma_h%d' % k, c), None) for k, c in enumerate(('#3f9e34', '#67bf3c'))]
    for i in range(11):
        a = i * 6.283 / 11 + rnd.uniform(-.15, .15)
        arriba = i % 2
        obj('fronda', fr[arriba], padre=g, loc=copa_ + Vector((0, 0, .1 * arriba)),
            rot=(rnd.uniform(-.15, .15), -.28 if arriba else .06, a), esc=(.88 if arriba else 1.0,) * 3)
    coco = material('coco', '#7a4a26', .75, relieve=.6, escala_relieve=16)
    for i in range(4):
        a = i * 1.6 + .4
        bola(g, copa_ + Vector((math.cos(a) * .17, math.sin(a) * .17, -.12)), .14, coco)
    return g

# ---------- matas, flores, hierba ----------
def flor_mesh(color):
    def f():
        V, F = [], []
        for i in range(5):
            a = i * 6.283 / 5
            c = Vector((math.cos(a) * .055, math.sin(a) * .055, 0))
            n = len(V)
            V.append(Vector((0, 0, 0)))
            for k in range(7):
                b = a - math.pi * .75 + k / 6 * math.pi * 1.5
                V.append(c + Vector((math.cos(b) * .042, math.sin(b) * .042, .018)))
            F.extend([(n, n + k, n + k + 1) for k in range(1, 7)])
        return de_datos('flor', V, F, material('petalo' + color, color, .6, variacion=.08, emision=color, fuerza=.1), suave=False)
    return cache(('flor', color), f)

def flor(g, p, color, s=1.0):
    obj('flor', flor_mesh(color), padre=g, loc=p, rot=(rnd.uniform(-.3, .3) + .25, rnd.uniform(-.3, .3), rnd.uniform(0, 6)), esc=s)
    bola(g, Vector(p) + Vector((0, 0, .02 * s)), .026 * s, material('polen', '#ffc21c', .5), sub=1)

def mata(x, y, z, ry=0, s=1, flores=None, padre=None):
    g = grupo('mata', x, y, z, ry, s, padre)
    mats = [hoja_mat('hoja_mata%d' % k, c) for k, c in enumerate(('#338c36', '#4fae3c', '#7ac943'))]
    bola(g, (0, 0, .12), .24, material('copa_dentro', '#2c7430', .8), esc=(1, 1, .7))
    copa(g, (0, 0, .17), (.27, .27, .2), mats, 12, .75, 40)
    if flores:
        for i in range(9):
            a = i * 2.39996; r = .36 * math.sqrt((i + .5) / 9)
            flor(g, (math.cos(a) * r, math.sin(a) * r, .38 - r * .45), flores, 1.15)
    return g

def mechon(color, sem):
    def f():
        g = random.Random(sem); V, F = [], []
        for i in range(11):
            a = g.uniform(0, 6.283); r = g.uniform(0, .1)
            p = Vector((math.cos(a) * r, math.sin(a) * r, -.02))
            d = Vector((math.cos(a) * g.uniform(.1, .6), math.sin(a) * g.uniform(.1, .6), 1)).normalized()
            l = g.uniform(.13, .26); w = Vector((-math.sin(a), math.cos(a), 0)) * .022
            m = p + d * l * .6
            punta = p + d * l + Vector((math.cos(a), math.sin(a), -.35)) * l * .25
            n = len(V)
            V.extend([p - w, p + w, m + w * .7, m - w * .7, punta])
            F.extend([(n, n + 1, n + 2, n + 3), (n + 3, n + 2, n + 4)])
        return de_datos('mechon', V, F, material('brizna' + color, color, .75, variacion=.14), suave=False)
    return cache(('mechon', color, sem), f)

def _hierba(padre):
    g = grupo('hierba', padre=padre)
    pts = []
    paso = .3
    for z in np.arange(-13.5, 13.5, paso):
        for x in np.arange(-19.5, 19.5, paso):
            pts.append((x + rnd.uniform(-.14, .14), z + rnd.uniform(-.14, .14)))
    q = np.array(pts)
    ok = es_cesped(q)
    from terreno import ruido
    tono = ruido(q, .4, 2)
    ms = [[mechon(c, k) for k in range(3)] for c in ('#52a832', '#72c33c', '#9ed648')]
    n = 0
    for (x, z), o, t in zip(q, ok, tono):
        if not o or rnd.random() < .25: continue
        banda = 0 if t > .12 else 2 if t < -.15 else 1
        obj('m', ms[banda][rnd.randrange(3)], padre=g, loc=P(x, altura(x, z), z), rot=(0, 0, rnd.uniform(0, 6)), esc=rnd.uniform(.7, 1.25))
        n += 1
    # corros de flores
    cols = ('#ffffff', '#ffd43b', '#ff8fb4', '#ff6b6b', '#c59bff')
    q = np.array([(rnd.uniform(-18, 18), rnd.uniform(-12, 11)) for _ in range(900)])
    ok = es_cesped(q); hechos = 0
    for (x, z), o in zip(q, ok):
        if not o or hechos >= 95: continue
        hechos += 1; c = cols[rnd.randrange(5)]
        for _ in range(rnd.randrange(3, 8)):
            px, pz = x + rnd.uniform(-.45, .45), z + rnd.uniform(-.45, .45)
            flor(g, P(px, altura(px, pz) + rnd.uniform(.1, .18), pz), c, rnd.uniform(.9, 1.3))

# ---------- huerta ----------
def _lechuga():
    def f():
        g = random.Random(9); V, F = [], []
        for capa, (n, r, alto) in enumerate(((7, .25, .08), (6, .19, .15), (5, .12, .2))):
            for i in range(n):
                a = i * 6.283 / n + capa * .5
                u = Vector((math.cos(a), math.sin(a), 0)); l = Vector((-u.y, u.x, 0))
                b = len(V)
                V.append(Vector((0, 0, .02 + capa * .03)))
                for k in range(7):
                    t = -1 + k / 3
                    V.append(u * r * (1 - .25 * t * t) + l * t * r * .55 + Vector((0, 0, alto + g.uniform(-.025, .025))))
                F.extend([(b, b + k, b + k + 1) for k in range(1, 7)])
        return de_datos('lechuga', V, F, material('lechuga', '#a5e054', .6, variacion=.12, ruido=.14, escala=12), suave=True)
    return cache('lechuga', f)

def _calabaza():
    def f():
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=16, radius=1)
        for v in bm.verts:
            c = v.co; a = math.atan2(c.y, c.x)
            k = 1 - .13 * (1 - abs(math.sin(a * 4)) ** .5)
            c.x *= k; c.y *= k; c.z *= .68 * (1 - .18 * max(0, 1 - math.hypot(c.x, c.y) * 1.8))
        return de_bmesh('calabaza', bm, mat=material('calabaza', '#ff8c14', .45, brillo=.25, variacion=.12, emision='#ff6a00', fuerza=.05))
    return cache('calabaza', f)

def bancal(x, y, z, ry=0, w=3, d=2, cultivo='tomate', padre=None):
    g = grupo('bancal', x, y, z, ry, 1, padre)
    madera = material('tabla', '#b27b48', .8, ruido=.2, escala=7, relieve=.4)
    tierra = material('tierra_bancal', '#74422a', .95, relieve=.9, escala_relieve=8)
    for s in (-1, 1):
        caja(g, (0, s * d / 2, .12), (w + .16, .13, .24), madera, r=.03)
        caja(g, (s * w / 2, 0, .12), (.13, d, .24), madera, r=.03)
        for t in (-1, 1):
            caja(g, (s * w / 2, t * d / 2, .17), (.2, .2, .36), madera, r=.05)
    caja(g, (0, 0, .08), (w, d, .18), tierra, r=.02)
    verde = [hoja_mat('hoja_huerta%d' % k, c) for k, c in enumerate(('#3c9a35', '#5cb83c'))]
    nx = max(3, int(w / .62))
    for fila in (-1, 0, 1) if d > 2 else (-.75, .75):
        yy = fila * d * .3
        for i in range(nx):
            xx = -w / 2 + w / nx * (i + .5) + rnd.uniform(-.04, .04)
            if cultivo == 'tomate':
                cil(g, (xx, yy, .55), .022, .8, madera, n=7)
                for k, h in enumerate((.3, .48, .65)):
                    obj('hojas', racimo(verde[k % 2], 16, .15, .17, .055, 60 + k), padre=g, loc=(xx, yy, h), rot=(0, 0, rnd.uniform(0, 6)), esc=1 - k * .14)
                rojo = material('tomate', '#f0331f', .3, brillo=.4, emision='#d81800', fuerza=.08)
                for k in range(5):
                    a = rnd.uniform(-2.8, -.3)
                    bola(g, (xx + math.cos(a) * .19, yy + math.sin(a) * .19, rnd.uniform(.28, .64)), .085, rojo)
            elif cultivo == 'lechuga':
                obj('lechuga', _lechuga(), padre=g, loc=(xx, yy, .17), rot=(0, 0, rnd.uniform(0, 6)), esc=rnd.uniform(.95, 1.15))
            else:
                s = rnd.uniform(.17, .25)
                obj('calabaza', _calabaza(), padre=g, loc=(xx, yy, .19 + s * .55), rot=(0, 0, rnd.uniform(0, 6)), esc=s)
                cil(g, (xx, yy, .19 + s * 1.2), .032, .11, verde[0], r2=.02, n=7, rot=(.2, .25, 0))
                for k in range(3):
                    V, F = [], []
                    a = rnd.uniform(0, 6)
                    _hoja(V, F, Vector((0, 0, 0)), Vector((math.cos(a), math.sin(a), .35)), .3, .13, .3)
                    obj('hoja', de_datos('hojacal', V, F, verde[k % 2]), padre=g, loc=(xx, yy, .2))
    return g

def valla(x, y, z, ry=0, largo=2.8, padre=None):
    g = grupo('valla', x, y, z, ry, 1, padre)
    blanco = material('valla', '#fffaf0', .65, ruido=.06, relieve=.2)
    n = int(largo / .36) + 1
    for i in range(n):
        xx = i * largo / (n - 1)
        caja(g, (xx, 0, .32), (.14, .09, .68), blanco, r=.03, rot=(0, rnd.uniform(-.04, .04), 0))
        cil(g, (xx, 0, .66), .07, .09, blanco, n=16, rot=(math.pi / 2, 0, 0), bisel=.025)
    for h in (.22, .48):
        caja(g, (largo / 2, .065, h), (largo + .14, .06, .09), blanco, r=.02)
    return g

# ---------- colocación ----------
def colocar_vegetacion():
    rnd.seed(101); _c.clear()
    p = grupo('vegetacion')
    for i, (x, z) in enumerate(((-16, 7.2), (-13.9, 9.6), (-11.8, 9.9), (-5.6, 3.9), (-15.9, -.9))):
        naranjo(x, .5, z, i, .95 + i % 2 * .15, p)
    cips = ((-12, -9.9, 2.4), (-5.6, -10.9, 2.9), (-.2, -10.9, 3.4), (3.1, -11, 2.4), (15.4, -10, 2.9), (17, -7.3, 3.4),
            (-.95, -10.6, 2.3), (-16.9, -6.4, 2.6))
    for i, (x, z, h) in enumerate(cips):
        cipres(x, .5, z, i, 1, h, p)
    palmera(16.3, .5, 3.9, 1.2, 1, p)
    palmera(3.6, altura(3.6, 11), 11.1, -.6, .8, p)
    palmera(7.2, .5, 2.1, 2, .88, p)
    # bancales sobre la tierra labrada
    for (x, z, w, d, g), c in zip(HUERTAS, ('tomate', 'lechuga', 'calabaza')):
        bancal(x, .55, z, g, w - .5, d - .3, c, p)
    valla(-7.2, .5, 11.0 - .15, .02, 2.5, p)
    # matas: borde de la isla y pie de árboles
    sitios = []
    for _ in range(3000):
        k = rnd.randrange(len(COSTA))
        if PLAYA[k] > .05: continue
        pt = COSTA[k] - NORMAL[k] * rnd.uniform(.45, 1.3)
        if all(np.hypot(*(pt - o)) > 1.15 for o in sitios):
            sitios.append(pt)
        if len(sitios) >= 70: break
    extra = [(-6.9, 2.9), (-4.4, 5.2), (-12.6, 6.2), (-10.2, 5.4), (6.9, -2.6), (2.6, 3.9), (-2.8, 3.9), (-11.3, -.6), (14.7, -1.6), (1.5, -2.8), (-14.9, 1.9), (9.6, -2.2)]
    q = np.array(sitios + [np.array(e) for e in extra])
    ok = es_cesped(q)
    colores = (None, '#ffffff', None, '#ff8fb4', None, '#ffd43b', None, '#ff6b6b')
    for i, ((x, z), o) in enumerate(zip(q, ok)):
        if o:
            mata(x, altura(x, z), z, rnd.uniform(0, 6), rnd.uniform(.75, 1.2), colores[i % 8], p)
    _hierba(p)
    return p
