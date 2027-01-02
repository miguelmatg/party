"""Faro, barcas, sombrillas, farolas, cajas de naranjas, macetas, animales y embarcadero.
colocar_decorado() -> vacío padre. Cada función devuelve un vacío colocable (x,y,z three, ry, s)."""
import math, random
import bpy, bmesh
from mathutils import Vector
from comun import *
from terreno import altura, MAR, roca_mesh, _cinta
from vegetacion import flor, racimo, hoja_mat, copa
import numpy as np

rnd = random.Random(202)
PI = math.pi

def _malla(g, nombre, V, F, mat, suave=True):
    me = de_datos(nombre, V, F, mat, suave)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return obj(nombre, me, padre=g)

def _torno(g, perfil, mat, n=32, loc=(0, 0, 0)):
    """Sólido de revolución; perfil = [(radio, z), ...] de abajo arriba."""
    V = [(r * math.cos(i / n * 2 * PI), r * math.sin(i / n * 2 * PI), z) for r, z in perfil for i in range(n)]
    F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(perfil) - 1) for i in range(n)]
    F += [tuple(range(n))[::-1], tuple(range((len(perfil) - 1) * n, len(perfil) * n))]
    o = _malla(g, 'torno', V, F, mat)
    o.location = loc
    return o

def _m():
    M = {}
    M['blanco'] = material('d_blanco', '#fff8ec', .6, ruido=.06, relieve=.3, escala_relieve=16, variacion=.03)
    M['rojo'] = material('d_rojo', '#e8384f', .5, brillo=.2, variacion=.04)
    M['azul'] = material('d_azul', '#1f8fd0', .5, brillo=.2, variacion=.04)
    M['amarillo'] = material('d_amarillo', '#ffc62e', .5, brillo=.2, variacion=.04)
    M['verde'] = material('d_verde', '#35a96a', .5, brillo=.2, variacion=.04)
    M['madera'] = material('d_madera', '#b9804a', .8, ruido=.22, escala=6, relieve=.5, variacion=.14)
    M['madera_o'] = material('d_madera_o', '#80522f', .85, ruido=.2, escala=7, relieve=.5)
    M['hierro'] = material('d_hierro', '#2f4750', .4, metalico=.5)
    M['piedra'] = material('d_piedra', '#d9ccb8', .85, ruido=.12, relieve=.5)
    M['barro'] = material('d_barro', '#d2693c', .8, ruido=.12, relieve=.3, variacion=.12)
    M['luz'] = material('d_luz', '#fff2b0', .3, emision='#ffc64a', fuerza=2.2, variacion=0)
    M['cuerda'] = material('d_cuerda', '#e0c58c', .9, variacion=.1)
    M['naranja'] = material('naranja', '#ff8a10', .4, brillo=.3, variacion=.08, emision='#ff6a00', fuerza=.08, relieve=.15, escala_relieve=40)
    M['negro'] = material('d_negro', '#2a2228', .5)
    return M

# ---------- faro ----------
def faro(M, x, y, z, ry=0, s=1, padre=None):
    g = grupo('faro', x, y, z, ry, s, padre)
    _torno(g, [(1.35, -.15), (1.32, .18), (1.18, .3)], M['piedra'])
    r = lambda h: 1.02 - h * .095
    for i in range(5):
        a, b = .3 + i * .9, .3 + (i + 1) * .9
        _torno(g, [(r(a), a), (r(b), b)], M['blanco'] if i % 2 else M['rojo'])
    # puerta y ventanas mirando a la cámara
    fr = lambda h: -r(h) - .005
    caja(g, (0, fr(.75) + .02, .68), (.56, .16, .82), M['madera_o'], r=.06)
    cil(g, (0, fr(.75) + .02, 1.09), .28, .16, M['madera_o'], rot=(PI / 2, 0, 0))
    caja(g, (0, fr(.75) - .05, .25), (.8, .34, .12), M['piedra'], r=.04)
    bola(g, (.14, fr(.75) - .075, .72), .045, M['amarillo'])
    for h in (2.35, 3.9):
        caja(g, (0, fr(h) + .06, h), (.36, .12, .44), M['hierro'], r=.12)
        caja(g, (0, fr(h) + .03, h), (.24, .1, .32), M['luz'], r=.08)
        caja(g, (0, fr(h), h - .27), (.48, .16, .08), M['blanco'], r=.02)
    # balcón con barandilla
    _torno(g, [(.6, 4.76), (.88, 4.86), (.88, 4.98), (.82, 5.0)], M['hierro'])
    for i in range(14):
        a = i / 14 * 2 * PI
        cil(g, (math.cos(a) * .8, math.sin(a) * .8, 5.2), .025, .42, M['blanco'], n=8)
    tubo(g, [(math.cos(i / 32 * 2 * PI) * .8, math.sin(i / 32 * 2 * PI) * .8, 5.42) for i in range(33)], .04, M['blanco'])
    cil(g, (0, 0, 5.38), .42, .76, M['luz'], n=16)
    for i in range(8):
        a = i / 8 * 2 * PI
        cil(g, (math.cos(a) * .43, math.sin(a) * .43, 5.38), .032, .78, M['hierro'], n=8)
    _torno(g, [(.7, 5.75), (.66, 5.84), (.52, 6.1), (.28, 6.32), (.06, 6.42)], M['rojo'])
    bola(g, (0, 0, 6.52), .11, M['amarillo']); cil(g, (0, 0, 6.72), .02, .35, M['hierro'], n=6)
    l = bpy.data.lights.new('luz_faro', 'POINT'); l.energy = 30; l.color = (1, .72, .3); l.shadow_soft_size = .3
    obj('luz_faro', l, padre=g, loc=(0, -.8, 5.4))
    mats = [material('d_roca%d' % k, c, .85, ruido=.15, escala=4, relieve=.8, escala_relieve=5) for k, c in enumerate(('#a5958a', '#bfab92', '#8e8084'))]
    rocas = [roca_mesh('rocafaro%d' % k, mats[k % 3], 60 + k, 3, .35, .28) for k in range(4)]
    for i in range(11):
        a = i / 11 * 2 * PI
        if -2.0 < math.atan2(math.sin(a), math.cos(a)) < -1.15: continue   # paso a la puerta
        s_ = rnd.uniform(.28, .55)
        obj('roca', rocas[i % 4], padre=g, loc=(math.cos(a) * 1.4, math.sin(a) * 1.4, s_ * .25), rot=(0, 0, rnd.uniform(0, 6)), esc=(s_, s_, s_ * .75))
    return g

# ---------- barcas ----------
def barca(M, x, y, z, ry=0, s=1, color='azul', vela=False, red=True, remos=True, padre=None):
    g = grupo('barca', x, y, z, ry, s, padre)
    NS, NP = 17, 13
    def casco(k, ancho, fondo, alto):
        V = []
        for i in range(NS):
            u = i / (NS - 1); xx = -1.25 + 2.75 * u
            w = ancho * (math.sin(PI * (.16 + .84 * u)) ** .75 if u < .999 else 0) + .015
            top = alto + .22 * (2 * u - 1) ** 2
            for j in range(NP):
                a = -PI / 2 + PI * j / (NP - 1)
                V.append((xx * k, math.sin(a) * w, top - (top - fondo) * math.cos(a) ** .6 if math.cos(a) > 0 else top))
        F = [(i * NP + j, (i + 1) * NP + j, (i + 1) * NP + j + 1, i * NP + j + 1) for i in range(NS - 1) for j in range(NP - 1)]
        return V, F
    V, F = casco(1, .66, -.16, .42)
    F.append(tuple(range(NP)))
    _malla(g, 'casco', V, F, M[color])
    V2, F2 = casco(.93, .56, .06, .43)
    F2.append(tuple(range(NP)))
    _malla(g, 'interior', V2, F2, M['madera'])
    for lado in (0, NP - 1):
        tubo(g, [V[i * NP + lado] for i in range(NS)], .065, M['blanco'])
        tubo(g, [(p[0], p[1] * 1.012, p[2] - .17) for p in (V[i * NP + lado] for i in range(1, NS - 1))], .03, M['blanco'])
    tubo(g, [V[0], V[NP - 1]], .065, M['blanco'])
    for xx in (-.6, .4):
        caja(g, (xx, 0, .33), (.22, 1.12, .07), M['madera_o'], r=.02)
    if remos:
        for sgn in (-1, 1):
            a, b = Vector((.35, sgn * .25, .52)), Vector((-.35, sgn * 1.45, .12))
            tubo(g, [a, b], .035, M['madera'])
            d = (b - a).normalized()
            o = bola(g, b + d * .12, .14, M['madera'], esc=(1.7, .75, .22))
            o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('X', 'Z')
    if red:
        mat = material('d_red', '#3f9c94', .8)
        for k in range(7):
            t = k / 6
            tubo(g, [(-1.0 + t * .55 + .04 * math.sin(j * 2 + k), -.48 + j * .12, .44 + .14 * math.sin(PI * j / 8) + .03 * math.sin(j * 3 + k)) for j in range(9)], .012, mat)
        for j in range(9):
            tubo(g, [(-1.0 + k / 6 * .55 + .04 * math.sin(j * 2 + k), -.48 + j * .12, .44 + .14 * math.sin(PI * j / 8) + .03 * math.sin(j * 3 + k)) for k in range(7)], .012, mat)
        for k in range(5):
            bola(g, (-1.0 + k * .14, -.5 + (k % 2) * .04, .5), .075, M['naranja'])
    if vela:
        cil(g, (.15, 0, 1.45), .045, 2.5, M['madera_o'], n=10)
        V, F = [], []
        n = 10
        for i in range(n + 1):
            v = i / n
            for j in range(n + 1):
                u = j / n
                ancho = 1.15 * (1 - v)
                V.append((.2 + u * ancho, math.sin(u * PI) * .3 * (1 - v * .5), .72 + v * 1.9))
        F = [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(n) for j in range(n)]
        _malla(g, 'vela', V, F, M['blanco'])
        V2 = [(a, b + .008, c) for a, b, c in V]
        _malla(g, 'franja', [V2[i] for i in range(3 * (n + 1), 5 * (n + 1))], [tuple(k - 3 * (n + 1) for k in f) for f in F[3 * n:4 * n]], M[color])
        _malla(g, 'banderin', [(.15, 0, 2.72), (.15, 0, 2.5), (-.3, 0, 2.61)], [(0, 1, 2)], M['rojo'], False)
    return g

def _espuma_barca(x, z, s, ry, padre):
    m = material('espuma', '#ffffff', .6, variacion=0, emision='#c8fff8', fuerza=.18)
    a = np.linspace(0, 2 * PI, 30, endpoint=False)
    lx, lz = np.cos(a) * 1.65 * s + .12 * s, np.sin(a) * .72 * s
    pts = np.stack([x + lx * math.cos(ry) + lz * math.sin(ry), z - lx * math.sin(ry) + lz * math.cos(ry)], 1)
    _cinta('espuma_barca', pts, [.1 + .07 * math.sin(i * 1.7) for i in range(30)], MAR + .09, m, padre)

# ---------- playa ----------
def sombrilla(M, x, y, z, ry=0, s=1, color='rojo', padre=None):
    g = grupo('sombrilla', x, y, z, ry, s, padre)
    tela = grupo('tela', padre=g); tela.location = (0, 0, 1.72); tela.rotation_euler = (.06, .14, 0)
    cil(g, (-.05, 0, .88), .045, 1.78, M['blanco'], n=10, rot=(0, .05, 0))
    n, m = 10, 7
    for k in range(n):
        V = []
        for i in range(m + 1):
            r = i / m * 1.08
            for j in range(7):
                a = (k + j / 6) * 2 * PI / n
                onda = math.sin(PI * j / 6)
                rr = r * (1 - .03 * (1 - onda) * (i / m))
                h = .55 * (1 - (i / m) ** 1.8) + onda * .06 * (i / m) - (.09 * onda * (i == m))
                V.append((rr * math.cos(a), rr * math.sin(a), h))
        F = [(i * 7 + j, i * 7 + j + 1, (i + 1) * 7 + j + 1, (i + 1) * 7 + j) for i in range(m) for j in range(6)]
        _malla(tela, 'gajo', V, F, M[color] if k % 2 else M['blanco'])
        a = k * 2 * PI / n
        bola(tela, (1.06 * math.cos(a), 1.06 * math.sin(a), .0), .04, M[color], sub=1)
    bola(tela, (0, 0, .6), .09, M[color])
    # toalla a rayas
    t = grupo('toalla', padre=g); t.location = (1.05, -.15, .02); t.rotation_euler.z = rnd.uniform(-.25, .25)
    for i in range(9):
        caja(t, (0, -.72 + i * .18, .015), (.82, .181, .045), M[color] if i % 2 == 0 else M['blanco'], r=.012)
    for i in range(11):
        for e in (-1, 1):
            caja(t, (-.36 + i * .072, e * .85, .01), (.025, .09, .02), M['blanco'], r=0)
    caja(t, (0, .58, .09), (.5, .25, .12), M['amarillo'], r=.06)
    # pelota y cubo con pala
    p = grupo('pelota', padre=g); p.location = (-.75, -.65, .24)
    bola(p, (0, 0, 0), .25, M['blanco'], sub=3)
    for k, c in enumerate(('rojo', 'azul', 'amarillo')):
        o = bola(p, (0, 0, 0), .253, M[c], esc=(1, .22, 1), sub=3); o.rotation_euler.z = k * PI / 3 + .3
    _torno(g, [(.13, 0), (.18, .28), (.2, .3)], M['verde'], 16, (1.75, -.75, 0))
    tubo(g, [(1.55, -.85, .03), (1.25, -1.05, .05)], .025, M['rojo'])
    caja(g, (1.2, -1.08, .05), (.18, .15, .04), M['rojo'], r=.02, rot=(0, 0, .6))
    return g

# ---------- farola ----------
def farola(M, x, y, z, ry=0, s=1, padre=None):
    g = grupo('farola', x, y, z, ry, s, padre)
    _torno(g, [(.25, 0), (.25, .08), (.16, .14), (.14, .3), (.08, .38)], M['hierro'], 16)
    cil(g, (0, 0, 1.1), .055, 1.55, M['hierro'], n=10)
    for h in (.9, 1.78):
        _torno(g, [(.06, h - .05), (.11, h), (.06, h + .05)], M['hierro'], 12)
    _torno(g, [(.1, 1.86), (.2, 1.94)], M['hierro'], 4)
    _torno(g, [(.17, 1.95), (.25, 2.34)], M['luz'], 4)
    for i in range(4):
        a = i * PI / 2
        tubo(g, [(math.cos(a) * .18, math.sin(a) * .18, 1.94), (math.cos(a) * .26, math.sin(a) * .26, 2.35)], .022, M['hierro'])
    _torno(g, [(.38, 2.34), (.2, 2.48), (.08, 2.56)], M['hierro'], 4)
    bola(g, (0, 0, 2.62), .065, M['amarillo'])
    l = bpy.data.lights.new('luz_farola', 'POINT'); l.energy = 22; l.color = (1, .68, .28); l.shadow_soft_size = .25
    obj('luz_farola', l, padre=g, loc=(0, -.42, 2.05))
    return g

# ---------- cajas, macetas, barriles ----------
def caja_naranjas(M, x, y, z, ry=0, s=1, padre=None):
    g = grupo('cajanaranjas', x, y, z, ry, s, padre)
    caja(g, (0, 0, .05), (.9, .62, .08), M['madera_o'], r=.02)
    for h in (.15, .34):
        for e in (-1, 1):
            caja(g, (0, e * .31, h), (.94, .06, .14), M['madera'], r=.015)
            caja(g, (e * .45, 0, h), (.06, .6, .14), M['madera'], r=.015)
    for e in (-1, 1):
        for f in (-1, 1):
            caja(g, (e * .45, f * .31, .23), (.09, .09, .44), M['madera_o'], r=.015)
    for i in range(4):
        for j in range(3):
            bola(g, (-.3 + i * .2 + rnd.uniform(-.02, .02), -.18 + j * .18, .36 + rnd.uniform(-.02, .03)), .115, M['naranja'])
    for i in range(3):
        for j in range(2):
            bola(g, (-.2 + i * .2, -.09 + j * .18, .5), .112, M['naranja'])
    return g

def maceta(M, x, y, z, ry=0, s=1, color='#ff4f7b', padre=None):
    g = grupo('maceta', x, y, z, ry, s, padre)
    _torno(g, [(.19, 0), (.3, .42), (.35, .43), (.35, .52), (.28, .52)], M['barro'], 18)
    mats = [hoja_mat('hoja_maceta%d' % k, c) for k, c in enumerate(('#2f8a34', '#55b13c'))]
    copa(g, (0, 0, .6), (.24, .24, .16), mats, 9, .65, 70)
    for i in range(10):
        a = i * 2.39996; r = .31 * math.sqrt((i + .5) / 10)
        flor(g, (math.cos(a) * r, math.sin(a) * r, .82 - r * .35), color, 1.25)
    return g

def barril(M, x, y, z, ry=0, s=1, padre=None):
    g = grupo('barril', x, y, z, ry, s, padre)
    _torno(g, [(.25, 0), (.31, .18), (.33, .35), (.31, .52), (.25, .7)], M['madera'], 20)
    for h, r in ((.12, .3), (.58, .3)):
        _torno(g, [(r, h - .035), (r + .018, h), (r, h + .035)], M['hierro'], 20)
    return g

# ---------- animales ----------
def gallina(M, x, y, z, ry=0, s=1, color='blanco', picoteando=False, padre=None):
    g = grupo('gallina', x, y, z, ry, s, padre)
    pl = material('pluma_' + color, {'blanco': '#fffdf6', 'rojiza': '#c96a2e', 'parda': '#e8b45c'}[color], .75, relieve=.5, escala_relieve=22)
    pico = material('pico', '#ffab14', .45)
    bola(g, (0, 0, .34), .24, pl, esc=(1.2, .95, .95), sub=3)
    for k, (a, l) in enumerate(((.55, .17), (.95, .19), (1.35, .15))):
        bola(g, (-.27 - math.cos(a) * .07, 0, .38 + math.sin(a) * .12), .1, pl, esc=(l * 9, .42, .55), rot=(0, -a + PI, 0))
    for e in (-1, 1):
        bola(g, (-.02, e * .21, .35), .14, pl, esc=(1.25, .4, .8), rot=(0, .25, 0))
        cil(g, (.02, e * .09, .08), .022, .17, pico, n=7)
        for a in (-.5, 0, .5):
            tubo(g, [(.02, e * .09, .015), (.02 + math.cos(a) * .1, e * .09 + math.sin(a) * .1, .012)], .015, pico)
    cabeza = Vector((.33, 0, .34) if picoteando else (.24, 0, .6))
    if not picoteando: bola(g, (.2, 0, .49), .12, pl, esc=(.9, .9, 1.4))
    bola(g, cabeza, .125, pl, sub=3)
    cil(g, cabeza + Vector((.14, 0, -.02)), .05, .12, pico, r2=.005, n=10, rot=(0, PI / 2 + (.7 if picoteando else 0), 0))
    for k in range(3):
        bola(g, cabeza + Vector((-.05 + k * .05, 0, .125 - abs(k - 1) * .02)), .038, M['rojo'], sub=2)
    bola(g, cabeza + Vector((.09, 0, -.09)), .032, M['rojo'], esc=(1, .8, 1.4))
    for e in (-1, 1):
        bola(g, cabeza + Vector((.06, e * .108, .025)), .022, M['negro'], sub=2)
    return g

def gato(M, x, y, z, ry=0, s=1, color='#f29b3a', dormido=False, padre=None):
    g = grupo('gato', x, y, z, ry, s, padre)
    pl = material('gato' + color, color, .8, relieve=.35, escala_relieve=25)
    claro = material('gato_claro', '#fff3e0', .8, relieve=.3, escala_relieve=25)
    rosa = material('gato_rosa', '#ff8f9c', .6)
    if dormido:
        bola(g, (0, 0, .16), .3, pl, esc=(1.15, 1, .6), sub=3)
        h = Vector((.22, -.17, .22))
        tubo(g, [(math.cos(a) * .36, math.sin(a) * .32, .09) for a in [2.4 + k * .22 for k in range(15)]], .07, pl)
    else:
        bola(g, (-.06, 0, .25), .23, pl, esc=(1.05, .95, 1.1), sub=3)
        bola(g, (.06, 0, .36), .16, pl, esc=(.9, .9, 1.3), sub=3)
        bola(g, (.16, 0, .36), .1, claro, esc=(.6, .9, 1.35))
        for e in (-1, 1):
            cil(g, (.17, e * .085, .15), .055, .3, pl, n=10, bisel=.02)
            bola(g, (.2, e * .085, .04), .065, claro, esc=(1.2, 1, .7))
        tubo(g, [(-.22, 0, .1), (-.42, .06, .1), (-.52, .1, .25), (-.5, .12, .48), (-.4, .12, .6)], .06, pl)
        h = Vector((.14, 0, .68))
    bola(g, h, .19, pl, esc=(.95, 1.08, .92), sub=3)
    bola(g, h + Vector((.14, 0, -.05)), .075, claro, esc=(.8, 1.3, .8))
    bola(g, h + Vector((.205, 0, -.025)), .022, rosa)
    for e in (-1, 1):
        cil(g, h + Vector((0, e * .11, .17)), .085, .15, pl, r2=.004, n=4, rot=(-e * .3, 0, 0))
        if dormido:
            tubo(g, [h + Vector((.178, e * .05, .025)), h + Vector((.182, e * .08, .008)), h + Vector((.165, e * .11, .022))], .01, M['negro'])
        else:
            bola(g, h + Vector((.17, e * .07, .03)), .03, M['negro'])
    return g

# ---------- embarcadero ----------
def embarcadero(M, x, y, z, ry=0, largo=4.4, padre=None):
    """Pasarela de tablas hacia +X local, con pilotes, norays y cuerda."""
    g = grupo('embarcadero', x, y, z, ry, 1, padre)
    n = int(largo / .27)
    for i in range(n):
        xx = i * largo / n + .13
        caja(g, (xx, rnd.uniform(-.03, .03), 0), (.235, 1.6 + rnd.uniform(-.06, .06), .1), M['madera'], r=.025, rot=(0, 0, rnd.uniform(-.025, .025)))
    caja(g, (largo - .65, 0, 0), (1.3, 2.4, .11), M['madera'], r=.03)
    for e in (-1, 1):
        caja(g, (largo / 2, e * .62, -.11), (largo, .14, .16), M['madera_o'], r=.02)
        cab = []
        for i in range(4):
            xx = .25 + i * (largo - .45) / 3
            yy = e * (1.18 if i == 3 else .84)
            cil(g, (xx, yy, -.45), .12, 1.5, M['madera_o'], n=12, bisel=.03)
            cil(g, (xx, yy, .36), .14, .07, M['cuerda'], n=12, bisel=.02)
            cab.append(Vector((xx, yy, .24)))
        for a, b in zip(cab, cab[1:]):
            tubo(g, [a.lerp(b, k / 8) + Vector((0, 0, -.16 * math.sin(PI * k / 8))) for k in range(9)], .028, M['cuerda'])
    barril(M, 0, 0, 0, 0, .8, g).location = (largo - .5, .6, .05)
    caja(g, (largo - .45, -.6, .27), (.45, .45, .42), M['madera_o'], r=.04, rot=(0, 0, .3))
    # salvavidas
    tubo(g, [(1.9 + math.cos(a) * .27, -.45 + math.sin(a) * .27, .13) for a in [i / 24 * 2 * PI for i in range(25)]], .085, M['blanco'])
    for k in range(4):
        tubo(g, [(1.9 + math.cos(a) * .27, -.45 + math.sin(a) * .27, .133) for a in [k * PI / 2 + i * .1 for i in range(6)]], .09, M['rojo'])
    return g

# ---------- colocación ----------
def colocar_decorado():
    rnd.seed(202)
    M = _m()
    p = grupo('decorado')
    suelo = lambda x, z: altura(x, z) + .01
    def pon(fn, x, z, *a, **k):
        return fn(M, x, suelo(x, z), z, *a, padre=p, **k)
    faro(M, 16.2, .45, 8.4, .1, .95, p)
    for x, z, ry, s, c, v in ((20.5, 2.6, .5, 1.1, 'azul', True), (8.5, 14.4, -.3, 1.0, 'rojo', True), (-21.5, -1, 1.1, .95, 'amarillo', True),
                              (-20.6, 4.9, .15, .95, 'azul', False)):
        barca(M, x, MAR + .05, z, ry, s, c, vela=v, red=not v, remos=not v, padre=p)
        _espuma_barca(x, z, s, ry, p)
    pon(barca, 13.2, 11.3, .4, .85, 'verde', vela=False)
    pon(sombrilla, 7.2, 10.7, .2, .85, 'rojo')
    pon(sombrilla, 11.4, 10.2, -.2, .9, 'azul')
    pon(sombrilla, 9.3, 3.4, .3, .9, 'amarillo')
    for x, z in ((-10.4, -1.7), (-5.9, -2.3), (4.1, -1.5), (2.4, 3.8), (-2.5, 3.3), (14.8, 1.2)):
        pon(farola, x, z)
    embarcadero(M, -16.9, .42, 3.05, PI, 4.2, p)
    for x, z, ry in ((-14.6, 8.6, .3), (-13.3, 8.9, -.4), (-6.0, 9.1, .15), (3.2, -2.6, .4), (-6.6, 3.9, -.3), (6.9, 1.4, .2)):
        pon(caja_naranjas, x, z, ry)
    cols = ('#ff4f7b', '#ffffff', '#ffd43b', '#c86bff', '#ff6b4a')
    for i, (x, z) in enumerate(((-12.9, -7.2), (-14.6, -2.5), (-6.0, -7.2), (-11.3, -7.0), (-1.4, -7.8), (-6.4, -.4), (-9.6, .6),
                                (3.6, 2.9), (-3.6, 2.9), (3.4, -2.2), (-3.5, -1.9), (15.0, -2.6), (-15.4, 2.9))):
        pon(maceta, x, z, i, .85 + .2 * (i % 3) / 2, color=cols[i % 5])
    for x, z, ry, c, pic in ((-6.6, 2.9, .4, 'blanco', False), (-5.6, 2.2, 2.6, 'rojiza', True), (-9.8, 5.2, -1.2, 'parda', True),
                             (-10.7, 4.4, -.5, 'blanco', False), (-1.6, 9.0, 3.6, 'rojiza', False), (-5.6, 10.0, -2.4, 'blanco', True)):
        pon(gallina, x, z, ry, 1.15, color=c, picoteando=pic)
    pon(gato, 3.9, 3.4, -1.9, 1.15, color='#f29b3a')
    pon(gato, -12.6, 8.2, -1.2, 1.1, color='#6d6a78')
    gato(M, 12.35, suelo(12.4, 10.4) + .07, 10.25, -1.4, 1.3, color='#ef8f2e', dormido=True, padre=p)
    return p
