"""La isla: relieve, suelos, acantilado, playa, mar, espuma, camino y plazas.
colocar_terreno() -> vacío padre. altura(x,z) y es_cesped(x,z) (coordenadas three) para colocar cosas."""
import math, random
import numpy as np
import bpy
import bmesh
from mathutils import Vector, noise, geometry
from comun import *

# ---------- datos de mundo.js ----------
ISLA = [(-18.5,8),(-12,11),(-3,10.6),(4,11.6),(12,11.2),(17.6,7),(17,1),(18.2,-6),(14,-11.5),(5,-11.6),(-4,-12.2),(-13,-11.6),(-18.4,-6),(-17.6,1)]
Z_IGLESIA = [(-17,-1.5),(-16.6,-7.5),(-11,-11),(-3,-11.2),(-.4,-7),(-1.5,-2.6),(-8,-1.5)]
Z_FERIA = [(.8,-10.8),(8,-11),(14.6,-9.4),(16,-4),(13.5,-.4),(8,-1.6),(2,-2.2)]
Z_PLAYA = [(3.4,11),(11.5,10.9),(17,7),(16.6,1.6),(11,.8),(7,3.6),(3,5.6)]
Z_PLAZA = [(-4.6,-2.1),(0,-3),(4.8,-1.8),(6,1.4),(3,4.3),(-2,4.2),(-6.4,2.6)]
CAMINO = [(-11,6.9),(-5.5,7.5),(-1,6),(4,7.2),(10,6.6),(13.2,2.9),(10.8,-.6),(12.2,-4.4),(7.5,-6.2),(2.6,-4.3),(-2.6,-5.9),(-8,-4.6),(-12.3,-5),(-13.6,-1),(-10.6,2.1),(-13.9,4.6)]
# huertas labradas (x, z, ancho, fondo, giro): debajo de los bancales
HUERTAS = [(-7.6,4.65,3.6,2.5,.12),(-3.4,9.65,2.8,1.75,-.05),(-8.8,9.95,3.0,1.7,.05)]
# sitios que deben quedar planos (x, z, radio): edificios, feria y decorado
PLANOS = [(-8.6,-8.9,5),(-14.7,-8,2.2),(-16,-3.9,2.2),(-2.9,-9.4,2.2),(.2,.5,3),(-4.6,.3,2.2),(-7.9,-.2,1.8),
 (4.9,.2,1.8),(12.2,-9.2,3.8),(5.6,-9.1,2.8),(8,-1.9,1.5),(1.5,-8.6,1.7),(16.2,-4.6,1.8),(-16.6,1,2),(16.2,8.4,2),
 (-16,7.2,1),(-13.6,9.6,1),(-11.6,9.9,1),(-5.6,4,1),(-15.9,-.9,1),(-6.9,10.3,1.8),(-4,10.3,1.5),(9.3,3.4,2),(7.2,2.1,1)]
SUELO, MAR = .5, -1.25

# ---------- curvas como en three ----------
def catmull(pts, tension, n):
    p = np.array(pts, float); N = len(p)
    t = np.linspace(0, 1, n, endpoint=False) * N
    i = t.astype(int) % N; w = (t - np.floor(t))[:, None]
    p0, p1, p2, p3 = p[(i - 1) % N], p[i], p[(i + 1) % N], p[(i + 2) % N]
    t0, t1 = tension * (p2 - p0), tension * (p3 - p1)
    return p1 + t0 * w + (-3 * p1 + 3 * p2 - 2 * t0 - t1) * w**2 + (2 * p1 - 2 * p2 + t0 + t1) * w**3

_cam = catmull(CAMINO, .5, 800); _cam = np.vstack([_cam, _cam[:1]])
_lon = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(_cam, axis=0), axis=1))])
LARGO = _lon[-1]
def en_camino(u):
    """Punto (x,z) y tangente unitaria a la fracción u de longitud (getPointAt)."""
    def pt(u):
        s = (u % 1) * LARGO
        return np.array([np.interp(s, _lon, _cam[:, 0]), np.interp(s, _lon, _cam[:, 1])])
    d = pt(u + .0005) - pt(u - .0005)
    return pt(u), d / np.linalg.norm(d)
def sitio(i):
    p, t = en_camino(.985 + i / 30)
    return (float(p[0]), float(p[1])), math.atan2(-t[1], t[0])

# ---------- distancias ----------
def dist_linea(q, linea, cerrada=True):
    """Distancia de los puntos q (N,2) a una polilínea y el índice del tramo más cercano."""
    a = linea; b = np.roll(linea, -1, axis=0)
    if not cerrada: a, b = a[:-1], b[:-1]
    ab = b - a; l2 = (ab**2).sum(1) + 1e-12
    D = np.empty(len(q)); I = np.empty(len(q), int)
    for k in range(0, len(q), 4000):
        c = q[k:k + 4000, None, :] - a[None]
        t = np.clip((c * ab).sum(2) / l2, 0, 1)
        d = ((c - t[..., None] * ab)**2).sum(2)
        j = d.argmin(1); I[k:k + 4000] = j
        D[k:k + 4000] = np.sqrt(d[np.arange(len(j)), j])
    return D, I

def dentro(q, poli):
    x, y = q[:, 0], q[:, 1]; r = np.zeros(len(q), bool)
    a = poli; b = np.roll(poli, -1, axis=0)
    for (x1, y1), (x2, y2) in zip(a, b):
        c = (y1 > y) != (y2 > y)
        r ^= c & (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1)
    return r

def sdf(q, poli):
    d, _ = dist_linea(q, poli)
    return np.where(dentro(q, poli), d, -d)   # positivo dentro

def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def ruido(q, esc, sem=0):
    return np.array([noise.noise(Vector((x * esc + sem * 13.1, y * esc - sem * 7.7, sem * .37))) for x, y in q])

# ---------- costa ----------
def _costa():
    c = catmull(ISLA, .6, 2000)
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([c, c[:1]]), axis=0), axis=1))])
    n = int(l[-1] / .13)
    s = np.linspace(0, l[-1], n, endpoint=False)
    cc = np.vstack([c, c[:1]])
    p = np.stack([np.interp(s, l, cc[:, 0]), np.interp(s, l, cc[:, 1])], 1)
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]
    nor = np.stack([t[:, 1], -t[:, 0]], 1)
    if ((p - p.mean(0)) * nor).sum() < 0: nor = -nor
    # peso de playa: costa de delante a la derecha
    b = suave(0, 3.5, p[:, 0] - .5) * suave(0, 3.0, 16.6 - p[:, 0]) * (p[:, 1] > 6)
    return p + nor * (b * 1.5)[:, None], nor, b
COSTA, NORMAL, PLAYA = _costa()
BORDE_Y = SUELO - PLAYA * 1.65     # altura del borde del terreno

def _alturas(q):
    """Altura del terreno en los puntos q (three x,z) y datos auxiliares."""
    d, i = dist_linea(q, COSTA)
    b = PLAYA[i]
    h = np.full(len(q), SUELO)
    dc, _ = dist_linea(q, _cam)
    plano = suave(1.7, 2.9, dc) * suave(.6, 2.2, d) * (1 - suave(0, .3, b))
    for x, z, r in PLANOS:
        plano *= suave(r * .8, r + 1.0, np.hypot(q[:, 0] - x, q[:, 1] - z))
    for zo in (_ZI, _ZF, _ZP, _ZZ):
        plano *= suave(-1.2, 0, -sdf(q, zo))
    for hx, hz, w, f, _ in HUERTAS:
        plano *= suave(1.0, 1.7, np.maximum(np.abs(q[:, 0] - hx) - w / 2 + 1, np.abs(q[:, 1] - hz) - f / 2 + 1))
    h += plano * np.clip(ruido(q, .33, 3) * 1.1 + .22, 0, 1) * .55
    caida = 1.65 * b * (1 - suave(0, 3.0, d))
    h -= caida
    return h, d, b, dc, plano

_ZI, _ZF, _ZP, _ZZ = (catmull(z, .6, 160) for z in (Z_IGLESIA, Z_FERIA, Z_PLAYA, Z_PLAZA))
_cache = {}
def altura(x, z):
    k = (round(x, 2), round(z, 2))
    if k not in _cache:
        _cache[k] = float(_alturas(np.array([k]))[0][0])
    return _cache[k]

def en_huerta(x, z, m=0):
    for hx, hz, w, d, g in HUERTAS:
        c, s = math.cos(g), math.sin(g); dx, dz = x - hx, z - hz
        if abs(dx * c - dz * s) < w / 2 + m and abs(dx * s + dz * c) < d / 2 + m: return True
    return False

def es_cesped(q):
    """q (N,2) -> booleano: hierba libre (ni camino, ni plazas, ni arena, ni huerta, ni edificios)."""
    h, d, b, dc, _ = _alturas(q)
    ok = (d > .35) & (dc > 1.75) & dentro(q, COSTA)
    for zo in (_ZI, _ZF, _ZP, _ZZ):
        ok &= sdf(q, zo) < -.15
    ok &= ~((b > .15) & (d < 3.6))
    for x, z, r in PLANOS:
        ok &= np.hypot(q[:, 0] - x, q[:, 1] - z) > r * .7
    ok &= np.array([not en_huerta(x, z, .1) for x, z in q])
    return ok

# ---------- utilidades de malla ----------
def color_vertices(me, nombre, cols):
    a = me.color_attributes.new(nombre, 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.asarray(cols, np.float32).ravel())

def mat_vertices(nombre, rug, bump=0, escb=9, grano=.06, escg=5):
    m = bpy.data.materials.new(nombre); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links.new
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rug
    at = N.new('ShaderNodeAttribute'); at.attribute_name = 'col'
    geo = N.new('ShaderNodeNewGeometry')
    ns = N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = escg; ns.inputs['Detail'].default_value = 3
    L(geo.outputs['Position'], ns.inputs['Vector'])
    r = N.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7
    r.inputs['To Min'].default_value = 1 - grano; r.inputs['To Max'].default_value = 1 + grano
    L(ns.outputs['Fac'], r.inputs['Value'])
    hs = N.new('ShaderNodeHueSaturation'); L(at.outputs['Color'], hs.inputs['Color']); L(r.outputs[0], hs.inputs['Value'])
    L(hs.outputs['Color'], b.inputs['Base Color'])
    if bump:
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = escb; L(geo.outputs['Position'], n2.inputs['Vector'])
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .07
        L(n2.outputs['Fac'], bp.inputs['Height']); L(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def roca_mesh(nombre, mat, sem, sub=3, cubica=.5, rugoso=.22):
    """Piedra irregular de radio ~1 (entre bola y cubo redondeado)."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        c = v.co
        k = max(abs(c.x), abs(c.y), abs(c.z))
        c *= (1 - cubica) + cubica / k * .85
        c *= 1 + rugoso * noise.noise(c * 1.6 + Vector((sem * 3.1, 0, 0))) * 1.6
    me = de_bmesh(nombre, bm, mat=mat); me.set_sharp_from_angle(angle=math.radians(32))
    return me

# ---------- suelo ----------
def _suelo(padre):
    rnd = random.Random(11)
    borde = [tuple(p) for p in COSTA]
    xs, zs = np.arange(-20, 20, .2), np.arange(-14, 14.5, .2)
    g = np.array([(x + (j % 2) * .1, z) for j, z in enumerate(zs) for x in xs])
    d, _ = dist_linea(g, COSTA)
    g = g[(d > .14) & dentro(g, COSTA)]
    pts = [Vector(p) for p in borde] + [Vector(p) for p in g]
    n = len(borde)
    V, _, F, *_ = geometry.delaunay_2d_cdt(pts, [], [list(range(n))], 1, 1e-5)
    q = np.array([(v.x, v.y) for v in V])
    h, d, b, dc, plano = _alturas(q)
    col = np.empty((len(q), 4)); col[:] = lin('#72c441')
    def mezcla(c, w):
        col[:] = col + (np.array(lin(c)) - col) * np.clip(w, 0, 1)[:, None]
    # manchas de césped
    mezcla('#93d64a', suave(-.05, .35, ruido(q, .35, 1)))
    mezcla('#55ab3c', suave(.05, .4, ruido(q, .55, 2)))
    mezcla('#a9dc55', suave(.2, .5, ruido(q, .9, 8)))
    orla = ruido(q, 1.4, 5) * .35
    def zona(zo, c, ribete='#c9a66a'):
        s = sdf(q, zo) + orla
        mezcla(ribete, suave(-.35, -.05, s)); mezcla(c, suave(-.05, .15, s))
    zona(_ZI, '#c7ab82'); zona(_ZZ, '#bfa47e')
    zona(_ZF, '#f2a94e', '#d99a52')
    mezcla('#f8bd62', suave(0, .4, sdf(q, _ZF)) * suave(-.1, .4, ruido(q, .6, 9)))
    # arena: zona de playa + franja de la costa en pendiente
    sa = np.maximum(sdf(q, _ZP) + orla, np.where(b > .1, (3.3 - d) * b + orla - .2, -9))
    mezcla('#caa45c', suave(-.35, -.05, sa)); mezcla('#f6d189', suave(-.05, .15, sa))
    mezcla('#fbe2a6', suave(0, .3, sa) * suave(0, .45, ruido(q, .7, 4)))
    mezcla('#d6a862', suave(-.5, -.78, h))           # arena mojada
    mezcla('#8f7f52', suave(-.95, -1.15, h))
    # sombra de humedad junto al camino
    mezcla('#8a6a43', (1 - suave(1.35, 1.75, dc + orla * .5)) * .85)
    # ondas de la arena y microrelieve
    arena = suave(0, .6, sa) * suave(1.6, 2.4, dc)
    fase = (q[:, 0] * .45 + q[:, 1]) * 9 + ruido(q, .8, 6) * 3
    h = h + arena * np.sin(fase) * .028 * (b > .05) + arena * ruido(q, 2.2, 7) * .02
    col[:, 3] = 1
    me = de_datos('suelo', [(x, -z, y) for (x, z), y in zip(q, h)], [f[::-1] for f in F], mat_vertices('m_suelo', .92, .45, 11, .1, 7))
    # normales hacia arriba
    me.update()
    if me.polygons and me.polygons[0].normal.z < 0:
        me.flip_normals()
    color_vertices(me, 'col', col)
    obj('suelo', me, padre=padre)
    # surcos de las huertas
    tierra = material('tierra_huerta', '#8a5130', .95, variacion=.12, relieve=.8, escala_relieve=7)
    surco = material('tierra_surco', '#9d6238', .95, relieve=.8, escala_relieve=8)
    terron = roca_mesh('terron', surco, 4, 2, .2, .35)
    for hx, hz, w, dd, giro in HUERTAS:
        gr = grupo('huerta', hx, SUELO, hz, giro, padre=padre)
        caja(gr, (0, 0, -.02), (w, dd, .14), tierra, r=.06)
        nf = int(dd / .36)
        for k in range(nf):
            y = -dd / 2 + dd / nf * (k + .5)
            cil(gr, (0, y, .05), .1, w - .15, surco, rot=(0, math.pi / 2, 0), n=10, bisel=.04)
            for _ in range(int(w * 5)):
                obj('terron', terron, padre=gr, loc=(rnd.uniform(-w / 2, w / 2), y + rnd.uniform(-.16, .16), .08), esc=rnd.uniform(.03, .07))

# ---------- acantilado ----------
def _anillo(nombre, idx, perfil, mat, padre, cerrado=False):
    """Banda a lo largo de la costa; perfil(i) -> [(salida, y), ...]."""
    filas = [perfil(i) for i in idx]; m = len(filas[0])
    V = []
    for i, f in zip(idx, filas):
        for s, y in f:
            p = COSTA[i] + NORMAL[i] * s
            V.append((p[0], -p[1], y))
    F = []
    n = len(idx)
    for k in range(n if cerrado else n - 1):
        a, b = k * m, ((k + 1) % n) * m
        for j in range(m - 1):
            F.append((a + j, a + j + 1, b + j + 1, b + j))
    me = de_datos(nombre, V, F, mat)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return obj(nombre, me, padre=padre)

def _acantilado(padre):
    rnd = random.Random(23)
    n = len(COSTA); ds = .13
    s = np.arange(n) * ds
    nz = lambda k, esc, sem: noise.noise(Vector((k * ds * esc, sem * 5.3, 0)))
    idx = list(range(n))
    fondo = -2.0
    yb = BORDE_Y
    def capa(y0, y1, sal, sem):   # fracciones de altura (0 fondo, 1 borde)
        def f(i):
            H = yb[i] - fondo
            o = sal + .09 * nz(i, 1.3, sem) + .04 * nz(i, 4.5, sem + 1)
            w = .05 * nz(i, .9, sem + 2)
            a, b = fondo + H * (y0 + w), fondo + H * (y1 + w)
            k = min(1, PLAYA[i] * 1.8)          # en la playa la banda se esconde bajo la arena
            o = o * (1 - k) - .22 * k
            a, b = a - .12 * k, b - .12 * k
            return [(o - .35, a - .02), (o - .04, a), (o, a + (b - a) * .25), (o + .02, a + (b - a) * .75), (o - .05, b), (-.3, min(b + .02, yb[i] - .01))]
        return f
    tierra1 = material('acant_tierra', '#84482c', .95, ruido=.14, escala=3, relieve=.9, escala_relieve=6)
    tierra2 = material('acant_ocre', '#c47b42', .95, ruido=.12, escala=2, relieve=.7, escala_relieve=7)
    tierra3 = material('acant_claro', '#f3c884', .95, ruido=.1, relieve=.6)
    _anillo('capa_alta', idx, capa(.74, 1.0, .03, 2), tierra1, padre, True)
    _anillo('capa_clara', idx, capa(.62, .74, .14, 5), tierra3, padre, True)
    _anillo('capa_media', idx, capa(.3, .62, .08, 8), tierra2, padre, True)
    _anillo('capa_baja', idx, capa(0, .32, .16, 11), tierra1, padre, True)
    # bloques de roca en dos hiladas
    mats = [material('roca%d' % k, c, .85, ruido=.16, escala=4, relieve=.8, escala_relieve=5) for k, c in
            enumerate(('#a8968a', '#bda88f', '#8f7f7c', '#c7b39a'))]
    rocas = [roca_mesh('bloque%d' % k, mats[k % 4], k + 1, 3, .65, .2) for k in range(8)]
    for fila, (frac, alto, sal, paso) in enumerate(((.13, .42, .34, .55), (.42, .28, .22, .8))):
        k = rnd.randrange(3)
        while k < n:
            ancho = rnd.uniform(.24, .55) * (1 if fila == 0 else .8)
            H = yb[k] - fondo
            if PLAYA[k] < .45 and (fila == 0 or rnd.random() < .6):
                p = COSTA[k] + NORMAL[k] * (sal + rnd.uniform(-.08, .08))
                t = NORMAL[k]
                obj('bloque', rocas[rnd.randrange(8)], padre=padre, loc=(p[0], -p[1], fondo + H * frac + rnd.uniform(-.06, .06)),
                    rot=(rnd.uniform(-.15, .15), rnd.uniform(-.15, .15), math.atan2(-t[1], t[0]) + math.pi / 2 + rnd.uniform(-.2, .2)),
                    esc=(ancho, rnd.uniform(.25, .36), alto * rnd.uniform(.6, 1.0) * H / 2))
            k += max(1, int(ancho * 1.9 / ds * (paso / .55)))
    # faldón de hierba que cae por el borde
    verde = material('faldon', '#6fc23f', .9, ruido=.12, escala=5, relieve=.6, escala_relieve=14)
    zonas_arena = _alturas(COSTA)  # para no poner hierba donde hay plaza o arena
    arena = (sdf(COSTA, _ZP) > -.6)
    def faldon(i):
        y = yb[i] + .02
        lengua = max(0, nz(i, 1.5, 30)) ** .5 * .5 + max(0, nz(i, 3.6, 31)) ** .7 * .3
        cae = (.13 + lengua) * max(0, 1 - PLAYA[i] * 4)
        if arena[i]: cae *= .3
        o = .04 * nz(i, 2, 33)
        return [(-.3, y - .03), (-.05, y + .035), (.14 + o, y + .01), (.24 + o, y - .08), (.22 + o, y - cae * .65 - .06), (.16 + o, y - cae - .08), (.06, y - .1)]
    sel = [i for i in idx if PLAYA[i] < .22]
    # tramos contiguos
    tramos, t = [], [sel[0]]
    for i in sel[1:]:
        if i == t[-1] + 1: t.append(i)
        else: tramos.append(t); t = [i]
    tramos.append(t)
    if len(tramos) > 1 and tramos[0][0] == 0 and tramos[-1][-1] == n - 1:
        tramos[0] = tramos.pop() + tramos[0]
    for t in tramos:
        _anillo('faldon', t, faldon, verde, padre, len(t) == n)

# ---------- mar ----------
def linea_agua():
    """Punto donde el agua toca la costa, para cada punto de COSTA."""
    d = np.where(PLAYA > .01, 0, 0.0)
    sal = []
    for i in range(len(COSTA)):
        b = PLAYA[i]
        if BORDE_Y[i] < MAR:      # playa: busca hacia dentro
            s = np.clip(1 - (SUELO - MAR) / (1.65 * b), 0, 1)
            u = .5 - math.sin(math.asin(1 - 2 * s) / 3)
            sal.append(-u * 3.0)
        else:
            sal.append(.5 * (1 - b) + .04)
    sal = np.array(sal)
    for _ in range(6):
        sal = (sal + np.roll(sal, 1) + np.roll(sal, -1)) / 3
    return COSTA + NORMAL * sal[:, None]

def _mar(padre):
    paso = .24
    xs, zs = np.arange(-46, 46, paso), np.arange(-36, 27, paso)
    nx, nz_ = len(xs), len(zs)
    X, Z = np.meshgrid(xs, zs); q = np.stack([X.ravel(), Z.ravel()], 1)
    orilla = linea_agua()[::3]
    s = -sdf(q, orilla)                       # distancia mar adentro
    s2 = s + ruido(q, .22, 12) * 1.6
    col = np.empty((len(q), 4)); col[:] = lin('#8aeee0')
    for d0, d1, c in ((.1, 1.4, '#3fd9d6'), (1.2, 3.6, '#17bdd2'), (3.4, 8, '#0f97c6'), (7.5, 17, '#1173b4')):
        w = suave(d0, d1, s2)[:, None]
        col = col + (np.array(lin(c)) - col) * w
    col[:, 3] = (1 - suave(.2, 4.8, s2)) * np.clip(.65 + ruido(q, .5, 16) * 1.6, 0, 1)          # alfa = cuánto hay de reflejos de fondo
    ola = (np.sin(q[:, 0] * 1.15 + q[:, 1] * 1.9 + ruido(q, .25, 13) * 4) * .045 +
           np.sin(q[:, 0] * -2.1 + q[:, 1] * 2.6 + ruido(q, .4, 14) * 4) * .022 + ruido(q, 1.1, 15) * .035)
    ola *= suave(-.5, 2, s)
    V = [(x, -z, MAR + y) for (x, z), y in zip(q, ola)]
    F = [(j * nx + i, (j + 1) * nx + i, (j + 1) * nx + i + 1, j * nx + i + 1) for j in range(nz_ - 1) for i in range(nx - 1)]
    m = bpy.data.materials.new('m_mar'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links.new
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .16; b.inputs['IOR'].default_value = 1.33
    at = N.new('ShaderNodeAttribute'); at.attribute_name = 'col'
    geo = N.new('ShaderNodeNewGeometry')
    nd = N.new('ShaderNodeTexNoise'); nd.inputs['Scale'].default_value = .8; L(geo.outputs['Position'], nd.inputs['Vector'])
    suma = N.new('ShaderNodeVectorMath'); suma.operation = 'MULTIPLY_ADD'; suma.inputs[1].default_value = (.9, .9, 0)
    L(nd.outputs['Color'], suma.inputs[0]); L(geo.outputs['Position'], suma.inputs[2])
    vo = N.new('ShaderNodeTexVoronoi'); vo.voronoi_dimensions = '2D'; vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = .95
    L(suma.outputs[0], vo.inputs['Vector'])
    ln = N.new('ShaderNodeMapRange'); ln.interpolation_type = 'SMOOTHSTEP'
    ln.inputs['From Min'].default_value = .02; ln.inputs['From Max'].default_value = .11
    ln.inputs['To Min'].default_value = 1; ln.inputs['To Max'].default_value = 0
    L(vo.outputs['Distance'], ln.inputs['Value'])
    mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L(ln.outputs[0], mu.inputs[0]); L(at.outputs['Alpha'], mu.inputs[1])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[7].default_value = lin('#8ef2e4')
    L(mu.outputs[0], mx.inputs[0]); L(at.outputs['Color'], mx.inputs[6])
    L(mx.outputs[2], b.inputs['Base Color'])
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 1.7; L(geo.outputs['Position'], n2.inputs['Vector'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .25
    L(n2.outputs['Fac'], bp.inputs['Height']); L(bp.outputs['Normal'], b.inputs['Normal'])
    me = de_datos('mar', V, F, m)
    color_vertices(me, 'col', col)
    me.shade_smooth()
    obj('mar', me, padre=padre)
    return orilla

# ---------- espuma y rocas ----------
def _cinta(nombre, pts, anchos, y, mat, padre, cerrada=True):
    n = len(pts)
    t = np.roll(pts, -1, 0) - np.roll(pts, 1, 0)
    if not cerrada: t[0], t[-1] = pts[1] - pts[0], pts[-1] - pts[-2]
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
    nor = np.stack([t[:, 1], -t[:, 0]], 1)
    V = []
    for p, v, a in zip(pts, nor, anchos):
        for s, dy in ((-1, 0), (0, .05 * min(1, a * 6)), (1, 0)):
            r = p + v * s * a / 2
            V.append((r[0], -r[1], y + dy))
    F = []
    for k in range(n if cerrada else n - 1):
        a, b = 3 * k, 3 * ((k + 1) % n)
        F += [(a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2)]
    me = de_datos(nombre, V, F, mat)
    me.update()
    if me.polygons[0].normal.z < 0: me.flip_normals()
    return obj(nombre, me, padre=padre)

def _espuma(padre):
    rnd = random.Random(5)
    w = linea_agua()
    n = len(w)
    blanca = material('espuma', '#ffffff', .6, variacion=0, emision='#c8fff8', fuerza=.18)
    tenue = material('espuma2', '#c9fbf2', .5, variacion=0, emision='#8ff0e4', fuerza=.12)
    k = np.arange(n) * .13
    nz = lambda esc, sem: np.array([noise.noise(Vector((x * esc, sem * 7.1, 0))) for x in k])
    def desplazada(off):
        t = np.roll(w, -4, 0) - np.roll(w, 4, 0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
        nor = np.stack([t[:, 1], -t[:, 0]], 1)
        if (nor * NORMAL).sum() < 0: nor = -nor
        return w + NORMAL * off[:, None]
    # orla pegada a la costa
    off = .14 + .09 * nz(1.5, 1)
    anch = np.clip(.3 + .35 * nz(.9, 2) + .22 * nz(3.5, 3), .08, .7)
    _cinta('espuma_orilla', desplazada(off), anch, MAR + .055, blanca, padre)
    # dos anillos rotos más fuera
    for nivel, (dist, a0, mat) in enumerate(((.85, .16, blanca), (1.75, .11, tenue))):
        pts = desplazada(dist + .35 * nz(.5, 5 + nivel) + .12 * nz(2, 8 + nivel))
        corte = nz(.75, 11 + nivel)
        anch = a0 * np.clip((corte - .02) * 4, 0, 1) * (1 + .6 * nz(3, 14))
        t = []
        for i in range(n):
            if anch[i] > .012: t.append(i)
            else:
                if len(t) > 4: _cinta('espuma_anillo', pts[t], anch[t], MAR + .07, mat, padre, False)
                t = []
    # brillos sueltos mar adentro
    brillo = material('brillo_mar', '#d8fbff', .3, variacion=0, emision='#bff4ff', fuerza=.25)
    dash = m_bola(1, 1)
    lejos = []
    while len(lejos) < 260:
        p = np.array((rnd.uniform(-36, 36), rnd.uniform(-27, 20)))
        lejos.append(p)
    q = np.array(lejos); d, _ = dist_linea(q, w)
    for (x, z), dd, fuera in zip(q, d, ~dentro(q, w)):
        if fuera and dd > 2.5:
            L = rnd.uniform(.16, .42)
            g = grupo('brillo', x, MAR + .07, z, rnd.uniform(-.15, .15), padre=padre)
            obj('b', dash, brillo, g, esc=(L, .028, .018))
            if rnd.random() < .45:
                obj('b', dash, brillo, g, loc=(L * .9, -.18, 0), esc=(L * .45, .025, .016))
    # rocas en el agua, con su espuma
    mats = [material('rocam%d' % k, c, .8, ruido=.15, escala=4, relieve=.8, escala_relieve=5) for k, c in enumerate(('#9d8d86', '#b7a38c', '#86787a'))]
    rocas = [roca_mesh('rocamar%d' % k, mats[k % 3], 40 + k, 3, .35, .28) for k in range(5)]
    musgo = material('musgo', '#6fae3c', .95, relieve=.7)
    def roca(x, z, r):
        obj('rocam', rocas[rnd.randrange(5)], padre=padre, loc=(x, -z, MAR + r * .15), rot=(rnd.uniform(-.2, .2), rnd.uniform(-.2, .2), rnd.uniform(0, 6)),
            esc=(r, r * rnd.uniform(.7, 1), r * rnd.uniform(.65, .95)))
        a = np.linspace(0, 2 * math.pi, 28, endpoint=False)
        anillo = np.stack([x + np.cos(a) * r * 1.22, z + np.sin(a) * r * 1.1], 1)
        _cinta('espuma_roca', anillo, [.08 + r * .22 * (1 + noise.noise(Vector((i * .4, x, z)))) for i in range(28)], MAR + .06, blanca, padre)
    for x, z, r in ((-20.6,7.6,.8),(-19.9,8.5,.45),(-21.2,6.9,.3),(19.6,-7.8,.75),(20.3,-6.9,.4),(-19.8,-10.4,.65),(-18.9,-11.4,.35),
                    (19.5,10.6,.7),(18.5,11.5,.45),(20.4,11.0,.28),(-6,13.3,.4),(-5.2,13.7,.24),(-14.5,13,.5),(19.9,1,.4),(9.5,-14.3,.5),(-9,-14.8,.45)):
        roca(x, z, r)
    # rocas que rematan donde el acantilado baja a la playa
    for i in np.where((PLAYA > .15) & (PLAYA < .75))[0][::6]:
        x, z = COSTA[i] + NORMAL[i] * .12
        roca(float(x), float(z), rnd.uniform(.28, .5))
    # piedras al pie del faro y en los extremos de la playa
    for x, z, r in ((17.6,8.4,.55),(17.1,9.4,.65),(16.1,10.1,.5),(17.9,7.2,.4),(.6,11.9,.5),(1.4,12.3,.3)):
        roca(x, z, r)

# ---------- camino y plazas ----------
def _empedrado(padre):
    rnd = random.Random(31)
    mort = material('mortero', '#b48a5c', .95, relieve=.5, escala_relieve=12)
    cols = ('#f6deb0', '#edcd9a', '#fbe8c2', '#e3bd8b', '#f1d2a8')
    mats = [material('adoquin%d' % k, c, .8, ruido=.09, escala=5, relieve=.35, escala_relieve=14) for k, c in enumerate(cols)]
    def adoquin(k):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
        for v in bm.verts:
            v.co.x *= 1 + rnd.uniform(-.22, .22); v.co.y *= 1 + rnd.uniform(-.22, .22)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.42, segments=3, affect='EDGES', profile=.5)
        return de_bmesh('adoq%d' % k, bm, mat=mats[k % 5])
    ad = [adoquin(k) for k in range(15)]
    # lecho de mortero
    n = 600
    pts = np.array([en_camino(i / n)[0] for i in range(n)])
    _cinta('lecho', pts, [2.55] * n, .52, mort, padre)
    # hiladas de adoquines
    paso = .33
    filas = int(LARGO / paso); paso = LARGO / filas
    for f in range(filas):
        p, t = en_camino(f / filas); nor = np.array((-t[1], t[0]))
        ang = math.atan2(-t[1], t[0])
        x = -1.08
        corr = rnd.uniform(0, .18)
        x += corr - .09
        while x < 1.08:
            w = rnd.uniform(.27, .43)
            if x + w > 1.14: w = 1.14 - x
            if w > .14:
                c = p + nor * (x + w / 2) + t * rnd.uniform(-.03, .03)
                obj('adoquin', ad[rnd.randrange(15)], padre=padre, loc=(c[0], -c[1], .545 + rnd.uniform(-.008, .012)),
                    rot=(0, 0, ang + rnd.uniform(-.08, .08)), esc=(paso * .47, w * .465, .05))
            x += w
    # bordillo
    piedra = [material('bordillo%d' % k, c, .75, ruido=.08, relieve=.3) for k, c in enumerate(('#fff6e2', '#e9dcc4', '#d8c9b4'))]
    bor = [m_caja(1, 1, 1, .3, 3).copy() for _ in range(3)]
    for m, mt in zip(bor, piedra):
        m.materials.clear(); m.materials.append(mt)
    for lado in (-1, 1):
        n = 2000
        lin_ = []
        for i in range(n + 1):
            p, t = en_camino(i / n); lin_.append(p + np.array((-t[1], t[0])) * 1.26 * lado)
        lin_ = np.array(lin_)
        l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(lin_, axis=0), axis=1))])
        s = 0
        while s < l[-1]:
            lg = rnd.uniform(.42, .62)
            a = np.array([np.interp(s, l, lin_[:, k]) for k in (0, 1)])
            b = np.array([np.interp(min(s + lg, l[-1]), l, lin_[:, k]) for k in (0, 1)])
            d = b - a; c = (a + b) / 2
            if np.linalg.norm(d) > .12:
                obj('bordillo', bor[rnd.randrange(3)], padre=padre, loc=(c[0], -c[1], .565), rot=(0, 0, math.atan2(-d[1], d[0])),
                    esc=(np.linalg.norm(d) * .92, .22, .17 + rnd.uniform(-.015, .015)))
            s += lg

def _sector(r0, r1, a0, a1, h, mat):
    """Losa en forma de dovela (centrada en el origen del grupo)."""
    na = max(2, int((a1 - a0) * r1 / .25))
    cont = [(r1 * math.cos(a), r1 * math.sin(a)) for a in np.linspace(a0, a1, na)] + \
           [(r0 * math.cos(a), r0 * math.sin(a)) for a in np.linspace(a1, a0, na)]
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in cont]
    cara = bm.faces.new(vs)
    e = bmesh.ops.extrude_face_region(bm, geom=[cara])
    arriba = [v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=arriba, vec=(0, 0, h))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    es = [ed for ed in bm.edges if all(v in arriba for v in ed.verts)]
    bmesh.ops.bevel(bm, geom=es, offset=.035, segments=2, affect='EDGES', profile=.5)
    return de_bmesh('dovela', bm, mat=mat)

def _plazas(padre):
    rnd = random.Random(41)
    # plaza central: anillos de dovelas alrededor del quiosco
    mats = [material('losa_p%d' % k, c, .75, ruido=.1, escala=3, relieve=.3) for k, c in
            enumerate(('#f8e3bd', '#eccb9c', '#e7a87e', '#fff0d4', '#d9b48e'))]
    centro = np.array((.2, .5))
    r = 1.7; k = 0
    while r < 7.5:
        ancho = .42 if k % 4 == 3 else .68
        n = max(8, int(2 * math.pi * (r + ancho / 2) / (.5 if ancho < .5 else .9)))
        da = 2 * math.pi / n
        tono = 2 if ancho < .5 else None
        for i in range(n):
            a = i * da + k * .37
            am = a + da / 2
            p = centro + np.array((math.cos(am), -math.sin(am))) * (r + ancho / 2)
            q = p[None]
            if sdf(q, _ZZ)[0] > .18 and dist_linea(q, _cam)[0][0] > 1.65 and math.hypot(p[0] + 4.6, p[1] - .3) > 1.4:
                mt = mats[tono] if tono is not None else mats[rnd.choice((0, 0, 1, 3, 4))]
                me = _sector(r + .025, r + ancho - .025, a + .025 / r, a + da - .025 / r, .075 + rnd.uniform(0, .012), mt)
                obj('losa', me, padre=padre, loc=P(centro[0], .5, centro[1]))
        r += ancho; k += 1
    # plaza de la iglesia: losas rectangulares a matajunta
    mats = [material('losa_i%d' % k, c, .8, ruido=.12, escala=3, relieve=.4) for k, c in
            enumerate(('#f3dcb2', '#e6c593', '#fbeaca', '#dcb78a'))]
    z = -11.4; f = 0
    while z < -1.2:
        alto = rnd.choice((.6, .72, .84))
        x = -17.4 + rnd.uniform(0, .7)
        while x < 0:
            w = rnd.uniform(.65, 1.25)
            p = np.array([(x + w / 2, z + alto / 2)])
            if sdf(p, _ZI)[0] > .45 and dist_linea(p, _cam)[0][0] > 1.9:
                g = caja(padre, P(x + w / 2, .525 + rnd.uniform(0, .012), z + alto / 2), (w - .06, alto - .06, .09), mats[rnd.randrange(4)], r=.035)
                g.rotation_euler.z = rnd.uniform(-.012, .012)
            x += w
        z += alto; f += 1
    # piedrecitas en el albero y conchas en la arena
    piedra = material('china', '#ffe0ae', .9, variacion=.2)
    concha = [material('concha%d' % k, c, .45, brillo=.3) for k, c in enumerate(('#fff4ea', '#ff9f9a', '#ffd0a0'))]
    ch = roca_mesh('china', piedra, 9, 2, .2, .25)
    cm = []
    for m in concha:
        c = roca_mesh('concha', m, 3, 2, .05, .1); cm.append(c)
    def reparte(zo, n, fn):
        lo, hi = zo.min(0), zo.max(0); puestos = 0
        q = np.array([(rnd.uniform(lo[0], hi[0]), rnd.uniform(lo[1], hi[1])) for _ in range(n * 3)])
        ok = (sdf(q, zo) > .1) & (dist_linea(q, _cam)[0] > 1.6)
        for (x, z), o in zip(q, ok):
            if o and puestos < n: fn(x, z); puestos += 1
    reparte(_ZF, 240, lambda x, z: obj('china', ch, padre=padre, loc=P(x, .5, z), rot=(0, 0, rnd.random() * 6), esc=rnd.uniform(.025, .065)))
    def pon_concha(x, z):
        s = rnd.uniform(.05, .11)
        obj('concha', cm[rnd.randrange(3)], padre=padre, loc=P(x, altura(x, z) + .02, z), rot=(0, 0, rnd.random() * 6), esc=(s, s * .75, s * .35))
    reparte(_ZP, 70, pon_concha)

def colocar_terreno():
    padre = grupo('terreno')
    _suelo(padre); _acantilado(padre); _mar(padre); _espuma(padre); _empedrado(padre); _plazas(padre)
    return padre
