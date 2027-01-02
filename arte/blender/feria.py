"""Feria: noria, tiovivo, puestos, banderines y guirnaldas.
Ejes locales: frente hacia -Y, Z arriba, origen en el suelo.
`colocar_feria()` lo pone todo; `casillas_tapadas()` comprueba que nada cruce el tablero."""
import math, random
from math import pi, sin, cos
from mathutils import Vector, Matrix, noise
import bpy, bmesh
import comun as C
from comun import obj, grupo, caja, cil, bola, tubo, de_datos, de_bmesh
import edificios as E
from edificios import (mt, pintura, madera, piedra, laton, hierro, luz, cara, prisma, toro, torno, barra,
                       poner, SUELO)

def esmalte(c): return mt(c, .2, variacion=.06, brillo=.6)
def tela(c):    return mt(c, .92, variacion=.03, ruido=.06, escala=6, relieve=.25, escala_relieve=40)
def espejo():   return mt('#cfe6f2', .03, variacion=.04, metalico=1.0)
def foco():     return luz('#ffd480', 2.8)

def bombilla(g, p, r=.05):
    bola(g, p, r, foco(), sub=1)

def giro(a, inc=0.0):
    return (Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(inc, 3, 'Y')).to_euler()

# ---------- noria ----------
def cabina(g, color):
    """Barquilla con toldo; origen en el eje del que cuelga."""
    lat = laton(); m = esmalte(color); crema = pintura('#fff4df')
    barra(g, (0, -.4, 0), (0, .4, 0), .035, lat)
    torno(g, (0, 0, -.82), ((0, 0), (.24, .01), (.36, .1), (.41, .34), (.44, .36), (.44, .41), (.37, .41), (.34, .14), (0, .12)), m, 12)
    toro(g, (0, 0, -.42), .43, .025, lat, 24, rot=(pi / 2, 0, 0))
    for i in range(6):   # lunares dorados y asientos
        a = i * pi / 3 + pi / 6
        bola(g, (.395 * cos(a), .395 * sin(a), -.6), .045, crema, (1, 1, 1), 1)
    for s in (-1, 1):
        caja(g, (s * .2, 0, -.57), (.14, .44, .07), pintura('#fff4df'), r=.025)
    for sx in (-1, 1):
        for sy in (-1, 1):
            barra(g, (sx * .27, sy * .27, -.43), (sx * .27, sy * .27, -.06), .018, crema, 6)
    n = 12
    for i in range(n):   # techo de gajos
        a0, a1 = i * 2 * pi / n, (i + 1) * 2 * pi / n
        perfil = ((.52, -.13), (.4, -.02), (.22, .06), (.02, .1))
        vs = []
        for r, z in perfil:
            vs += [(r * cos(a0), r * sin(a0), z), (r * cos(a1), r * sin(a1), z)]
        mm = m if i % 2 else crema
        obj('techo', de_datos('techo', vs, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(3)], mm), None, g)
        am = (a0 + a1) / 2
        bola(g, (.505 * cos(am), .505 * sin(am), -.14), .075, mm, (1, 1, .8), 1)
    bola(g, (0, 0, .13), .065, lat)
    bombilla(g, (0, -.24, -.14), .07)
    bombilla(g, (0, .24, -.14), .07)

def noria():
    g = obj('noria', None)
    R, zc = 3.1, 4.0
    rueda = obj('noria_rueda_eje', None, padre=g, loc=(0, 0, zc))   # gira sobre su Y local
    rojo, crema, ama, azul = pintura('#e8324f'), pintura('#fff1da'), pintura('#ffc62e'), pintura('#2677c0')
    colores = ['#2fb4d6', '#ffc62e', '#ff7a2f', '#62c24a', '#f0476b', '#9b5de5']
    n = 12
    def en(a, r, y): return Vector((r * cos(a), y, r * sin(a)))
    for y in (-.4, .4):
        for r, gr, m in ((R, .065, rojo), (R - .27, .038, rojo), (R * .56, .038, ama), (R * .22, .045, rojo)):
            toro(rueda, (0, y, 0), r, gr, m, 72)
        for i in range(n):
            a = i * 2 * pi / n
            barra(rueda, en(a, .3, y), en(a, R, y), .03, crema)
            b = a + pi / n
            barra(rueda, en(b, R * .22, y), en(b, R - .27, y), .017, crema, 6)
            for k in range(3):   # celosía de la llanta
                a0, a1, a2 = a + k * 2 * pi / n / 3, a + (k + .5) * 2 * pi / n / 3, a + (k + 1) * 2 * pi / n / 3
                barra(rueda, en(a0, R - .27, y), en(a1, R, y), .016, rojo, 5)
                barra(rueda, en(a1, R, y), en(a2, R - .27, y), .016, rojo, 5)
            barra(rueda, en(a, R * .56, y), en(b, R - .27, y), .012, ama, 5)
            barra(rueda, en(a + 2 * pi / n, R * .56, y), en(b, R - .27, y), .012, ama, 5)
    s = -.47
    for i in range(60):   # bombillas de la llanta (cara delantera)
        bombilla(rueda, en(i * pi / 30, R + .02, s), .058)
    for i in range(n):
        a = i * 2 * pi / n
        for k in (.36, .46, .66, .76):
            bombilla(rueda, en(a, R * k, s + .02), .038)
        barra(rueda, en(a, R - .1, -.4), en(a, R - .1, .4), .02, crema, 6)
        p = en(a, R - .1, 0)
        c = obj('noria_cabina_%02d' % i, None, padre=rueda, loc=p)   # contragirar al animar
        cabina(c, colores[i % 6])
    # cubo central con estrella
    cil(rueda, (0, 0, 0), .34, 1.15, ama, n=28, rot=(pi / 2, 0, 0), bisel=.05)
    cil(rueda, (0, -.6, 0), .56, .08, rojo, n=32, rot=(pi / 2, 0, 0), bisel=.02)
    pts = [((.48 if i % 2 == 0 else .2) * sin(i * pi / 5), (.48 if i % 2 == 0 else .2) * cos(i * pi / 5)) for i in range(10)]
    prisma(rueda, (0, -.68, 0), pts, .08, ama, .02)
    bola(rueda, (0, -.74, 0), .11, laton())
    for i in range(14):
        bombilla(rueda, en(i * pi / 7, .49, -.67), .036)
    # caballetes
    for y in (-.86, .86):
        for s in (-1, 1):
            barra(g, (s * 1.75, y, .25), (0, y, zc), .11, azul, 12)
            caja(g, (s * 1.75, y, .32), (.46, .34, .16), ama, r=.05)
        for z, x in ((1.5, 1.165), (2.7, .61)):
            barra(g, (-x, y, z), (x, y, z), .05, azul)
        barra(g, (-1.165, y, 1.5), (.61, y, 2.7), .03, azul); barra(g, (1.165, y, 1.5), (-.61, y, 2.7), .03, azul)
        cil(g, (0, y, zc), .2, .2, ama, n=24, rot=(pi / 2, 0, 0), bisel=.04)
    barra(g, (0, -.95, zc), (0, .95, zc), .09, hierro(), 12)
    # andén de madera con valla y escalones
    caja(g, (0, 0, .09), (4.5, 2.4, .18), piedra('#d9bd8c'), r=.05)
    for i in range(22):
        caja(g, (-2.1 + i * .2, 0, .2), (.185, 2.25, .05), madera('#c98a50'), r=.012)
    for s in (-1, 1):
        for x0, x1 in ((.55, 2.15),):
            a, b = s * x0, s * x1
            barra(g, (a, -1.12, .62), (b, -1.12, .62), .035, rojo)
            for i in range(9):
                x = a + (b - a) * i / 8
                barra(g, (x, -1.12, .2), (x, -1.12, .62), .02, crema, 6)
                bola(g, (x, -1.12, .66), .035, ama, sub=1)
    for k, (z, y) in enumerate(((.05, -1.46), (.13, -1.3))):
        caja(g, (0, y, z), (.95, .2, .1), piedra('#e6d2a8'), r=.03)
    for s in (-1, 1):   # farolas de la entrada
        barra(g, (s * .55, -1.12, .2), (s * .55, -1.12, 1.2), .04, azul)
        bola(g, (s * .55, -1.12, 1.28), .11, foco())
    return g

# ---------- caballito ----------
def _capsulas(bm, cadena):
    """Une esferas a lo largo de [(pos, radio), ...]; el remallado las funde."""
    for (p0, r0), (p1, r1) in zip(cadena, cadena[1:]):
        p0, p1 = Vector(p0), Vector(p1)
        n = max(2, int((p1 - p0).length / (min(r0, r1) * .35)) + 1)
        for i in range(n + 1):
            t = i / n
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r0 + (r1 - r0) * t,
                                       matrix=Matrix.Translation(p0.lerp(p1, t)))

def _fundido(nombre, cadenas, voxel=.018):
    bm = bmesh.new()
    for c in cadenas:
        _capsulas(bm, c)
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free()
    o = obj(nombre, me)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .6; s.iterations = 6
    dg = bpy.context.evaluated_depsgraph_get()
    nuevo = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    nuevo.shade_smooth()
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return nuevo

_caballo = {}
def mallas_caballo():
    if _caballo:
        return _caballo
    cuerpo = [
        [((-.2, 0, .02), .18), ((0, 0, -.01), .16), ((.2, 0, .02), .175)],
        [((.22, 0, .06), .13), ((.34, 0, .27), .095), ((.4, 0, .45), .085)],          # cuello
        [((.4, 0, .47), .11), ((.5, 0, .43), .085), ((.64, 0, .32), .062)],           # cabeza
    ]
    for y, dz in ((-.1, .0), (.1, .06)):   # manos al trote
        cuerpo.append([((.23, y, -.04), .085), ((.41, y, -.18 + dz), .05), ((.36, y, -.4 + dz * 2), .038)])
    for y, dx in ((-.11, 0), (.11, .1)):   # patas traseras
        cuerpo.append([((-.22, y, 0), .11), ((-.33 + dx * .5, y, -.24), .052), ((-.3 + dx, y, -.46), .038)])
    _caballo['cuerpo'] = _fundido('caballo_cuerpo', cuerpo)
    crin = [[((.4, 0, .6), .05), ((.31, 0, .52), .07), ((.24, 0, .38), .068), ((.17, 0, .22), .05), ((.1, 0, .17), .025)],
            [((.42, 0, .6), .04), ((.52, 0, .55), .045), ((.57, 0, .48), .02)]]
    _caballo['crin'] = _fundido('caballo_crin', crin, .016)
    cola = [[((-.34, 0, .1), .045), ((-.48, 0, .14), .075), ((-.57, 0, .01), .09), ((-.57, 0, -.18), .07), ((-.5, 0, -.3), .02)]]
    _caballo['cola'] = _fundido('caballo_cola', cola, .016)
    return _caballo

def caballo(g, pelo, crin, manta):
    M = mallas_caballo()
    obj('cuerpo', M['cuerpo'], esmalte(pelo), g)
    obj('crin', M['crin'], esmalte(crin), g)
    obj('cola', M['cola'], esmalte(crin), g)
    negro = mt('#1d1420', .15, variacion=0, brillo=.8)
    for s in (-1, 1):
        cil(g, (.39, s * .06, .6), .04, .13, esmalte(pelo), 0.004, n=10, rot=(-s * .3, -.15, 0))
        bola(g, (.505, s * .078, .465), .024, negro, sub=1)
        bola(g, (.655, s * .035, .335), .014, negro, sub=1)
    for p, dz in (((.36, -.1, -.43), 0), ((.36, .1, -.31), 0), ((-.3, -.11, -.49), 0), ((-.2, .11, -.49), 0)):
        cil(g, p, .052, .07, laton(), .042, n=12)
    oro = laton()
    toro(g, (.575, 0, .372), .074, .012, pintura('#e8324f'), 24, rot=(0, -.9, pi / 2))
    for s in (-1, 1):
        tubo(g, [(.585, s * .07, .37), (.48, s * .1, .36), (.3, s * .14, .24), (.12, s * .15, .18)], .012, pintura('#e8324f'))
        bola(g, (.575, s * .072, .37), .022, oro, sub=1)
        # manta con borde dorado y borla
        pts = [(-.19, .09), (.14, .09), (.16, -.09), (-.03, -.15), (-.21, -.09)]
        prisma(g, (0, s * .17, .0), pts, .04, esmalte(manta), .015)
        tubo(g, [(x, s * .195, z) for x, z in (pts[1], pts[2], pts[3], pts[4], pts[0])], .012, oro)
        bola(g, (-.03, s * .2, -.16), .028, oro, sub=1)
        bola(g, (.23, s * .17, .02), .035, oro, sub=1)
    bola(g, (-.02, 0, .15), .12, esmalte(manta), (1.35, 1.25, .55))
    for x in (-.15, .1):
        bola(g, (x, 0, .21), .055, pintura('#7a3b22'), (.8, 1.7, 1))
    for i in range(3):   # penacho
        bola(g, (.39 + .02 * i, 0, .66 + .045 * i), .045 - .008 * i, esmalte(manta), (.8, .8, 1.3), 1)

# ---------- tiovivo ----------
def _disco(g, z, r, h, m, n=48, b=.02):
    cil(g, (0, 0, z), r, h, m, n=n, bisel=b)

def tiovivo():
    g = obj('tiovivo', None)
    rojo, crema, oro, turq = pintura('#e8324f'), pintura('#fff1da'), laton(), pintura('#1fa3b8')
    _disco(g, .06, 2.18, .12, piedra('#d6bd92'), 64)
    _disco(g, .22, 2.06, .22, rojo, 64)
    _disco(g, .35, 2.1, .07, oro, 64)
    for i in range(20):
        a = (i + .5) * pi / 10
        c = cara(g, (2.06 * cos(a), 2.06 * sin(a), 0), a + pi / 2)
        prisma(c, (0, -.01, .22), [(-.2, -.07), (.2, -.07), (.2, .07), (-.2, .07)], .04, turq if i % 2 else crema, .03)
        bola(c, (0, -.045, .22), .045, oro, sub=1)
        bombilla(g, (2.13 * cos(a - pi / 20), 2.13 * sin(a - pi / 20), .35), .045)
    for i in range(32):   # tarima radial
        a = i * pi / 16
        caja(g, (1.3 * cos(a), 1.3 * sin(a), .385), (1.4, .33, .02), madera(('#d69a5c', '#b9763f')[i % 2]), r=.005, rot=(0, 0, a))
    # columna central con espejos
    cil(g, (0, 0, 1.68), .5, 2.65, crema, n=8, rot=(0, 0, pi / 8), bisel=.02)
    for i in range(8):
        a = i * pi / 4 + pi / 4
        c = cara(g, (.462 * cos(a), .462 * sin(a), 0), a + pi / 2)
        prisma(c, (0, -.015, .75), E.pts_arco(.27, 1.25), .02, espejo(), 0)
        E.dovelas(c, 0, 2.0, .135, oro, n=7, prof=.05, ancho=.045, y=-.025)
        for s in (-1, 1):
            barra(c, (s * .157, -.025, .72), (s * .157, -.025, 2.0), .022, oro)
        barra(c, (-.16, -.025, .73), (.16, -.025, .73), .025, oro)
        bombilla(c, (0, -.04, 2.25), .04)
    for z in (.5, 2.7):
        _disco(g, z, .6, .14, rojo, 32)
        toro(g, (0, 0, z + .07), .6, .025, oro, 32, rot=(pi / 2, 0, 0))
    # caballitos (giran aparte)
    eje = obj('tiovivo_giro_eje', None, padre=g)
    pelos = (('#fffaf0', '#ffc62e', '#e8324f'), ('#ff9ab8', '#fff4df', '#1fa3b8'), ('#7fd0ee', '#fff4df', '#ff7a2f'),
             ('#fffaf0', '#f0476b', '#1fa3b8'), ('#c9844c', '#fff1d0', '#62c24a'), ('#b89ae8', '#fff4df', '#ffc62e'))
    for i, cols in enumerate(pelos):
        a = i * pi / 3 + pi / 2 + .08
        r = 1.58
        z = 1.22 + (.18 if i % 2 else 0)
        h = obj('caballito_%d' % i, None, padre=eje, loc=(r * cos(a), r * sin(a), z), rot=(0, 0, a + pi / 2), esc=(1.26,) * 3)
        caballo(h, *cols)
        x, y = r * cos(a), r * sin(a)
        barra(eje, (x, y, .39), (x, y, 3.05), .028, oro)
        tubo(eje, [(x + .034 * cos(t * 1.1), y + .034 * sin(t * 1.1), 1.7 + t * .028) for t in range(40)], .01, oro)
        toro(eje, (x, y, .42), .06, .02, oro, 16, rot=(pi / 2, 0, 0))
    # techo
    R, z0 = 1.98, 3.05
    n = 16
    perfil = ((R, z0 + .2), (1.6, z0 + .46), (1.0, z0 + .68), (.5, z0 + .95), (.14, z0 + 1.22))
    for i in range(n):
        a0, a1 = i * 2 * pi / n, (i + 1) * 2 * pi / n
        am = (a0 + a1) / 2
        vs = []
        for k, (r, z) in enumerate(perfil):
            panza = .045 * sin(pi * k / (len(perfil) - 1)) + .012
            vs += [(r * cos(a0), r * sin(a0), z), (r * cos(am), r * sin(am), z + panza), (r * cos(a1), r * sin(a1), z)]
        fs = [(3 * k + j, 3 * k + j + 1, 3 * k + j + 4, 3 * k + j + 3) for k in range(len(perfil) - 1) for j in (0, 1)]
        obj('paño', de_datos('paño', vs, fs, tela(('#e8324f', '#fff1da')[i % 2])), None, g)
        tubo(g, [(r * cos(a0), r * sin(a0), z + .012) for r, z in perfil], .028, oro)
        # cenefa con medallón de espejo y festón
        c = cara(g, (R * cos(am) * math.cos(pi / n), R * sin(am) * math.cos(pi / n), 0), am + pi / 2)
        w = 2 * R * sin(pi / n)
        caja(c, (0, 0, z0 + .05), (w + .02, .09, .3), turq, r=.03)
        bola(c, (0, -.05, z0 + .05), .09, espejo(), (1.25, .25, 1), 2)
        toro(c, (0, -.055, z0 + .05), .105, .022, oro, 20)
        for s in (-1, 1):
            bombilla(c, (s * w * .34, -.07, z0 + .05), .04)
        for z in (z0 + .21, z0 - .11):
            barra(c, (-w / 2, -.03, z), (w / 2, -.03, z), .033, oro)
        for k in range(3):
            prisma(c, ((k - 1) * w / 3, -.01, z0 - .13), [(-w / 6, .03), (w / 6, .03)] + [(w / 6 * cos(pi * t / 6), -w / 6 * sin(pi * t / 6)) for t in range(0, 7)], .03, rojo if k == 1 else crema, .006)
        bola(g, (R * cos(a0), R * sin(a0), z0 + .27), .07, oro)
        for k in (1, 2, 3):
            r, z = perfil[k]
            bombilla(g, (r * cos(a0), r * sin(a0), z + .05), .04)
    cil(g, (0, 0, z0 - .03), R - .1, .04, crema, n=32)
    torno(g, (0, 0, z0 + 1.18), ((.22, 0), (.26, .08), (.1, .16), (.08, .22), (.2, .36), (.08, .48), (.03, .52), (.025, .85), (0, .85)), oro, 20)
    prisma(g, (.23, 0, z0 + 1.95), [(-.23, -.11), (.26, -.03), (-.23, .09)], .02, rojo)
    return g

# ---------- puestos ----------
def toldo(g, color, w=2.42):
    """Toldo de tela a rayas con ondas y faldón festoneado."""
    y0, y1, z0, z1 = -.66, .52, 2.08, 2.55   # delante bajo, detrás alto
    ns, sub, nv = 9, 6, 10
    mats = (tela(color), tela('#fff4df'))
    for s in range(ns):
        vs = []
        for j in range(nv + 1):
            v = j / nv
            for i in range(sub + 1):
                u = i / sub
                x = -w / 2 + w * (s + u) / ns
                z = z0 + (z1 - z0) * v + .055 * sin(pi * u) - .06 * sin(pi * v) + .012 * sin((s + u) * 2.1 + v * 7)
                vs.append((x, y0 + (y1 - y0) * v, z))
        q = sub + 1
        fs = [(j * q + i, j * q + i + 1, (j + 1) * q + i + 1, (j + 1) * q + i) for j in range(nv) for i in range(sub)]
        obj('toldo', de_datos('toldo', vs, fs, mats[s % 2]), None, g)
        # faldón
        vs = []; m = 5
        for k in range(m + 1):
            for i in range(sub + 1):
                u = i / sub
                x = -w / 2 + w * (s + u) / ns
                arriba = z0 + .055 * sin(pi * u) + .012 * sin((s + u) * 2.1)
                largo = .15 + .11 * sin(pi * u) ** .6 if 0 < u < 1 else .15
                vs.append((x, y0 - .035 * sin(pi * u * 2) * k / m - .02 * k / m, arriba - largo * k / m))
        fs = [(j * q + i, (j + 1) * q + i, (j + 1) * q + i + 1, j * q + i + 1) for j in range(m) for i in range(sub)]
        obj('faldon_toldo', de_datos('faldon_toldo', vs, fs, mats[s % 2]), None, g)
    barra(g, (-w / 2 - .05, y0, z0), (w / 2 + .05, y0, z0), .028, madera())
    barra(g, (-w / 2 - .05, y1, z1), (w / 2 + .05, y1, z1), .028, madera())
    for x in (-w / 2 - .06, w / 2 + .06):
        bola(g, (x, y0, z0), .055, laton()); bola(g, (x, y1, z1), .055, laton())

def cajon(g, loc, fruta, w=.62, d=.46, inc=.35):
    """Cajón de madera inclinado lleno de fruta."""
    c = obj('cajon', None, padre=g, loc=loc, rot=(inc, 0, 0))
    m = madera('#c8925a')
    caja(c, (0, 0, .015), (w, d, .03), m, r=.008)
    for z in (.065, .14):
        for s in (-1, 1):
            caja(c, (0, s * d / 2, z), (w, .03, .055), m, r=.01)
            caja(c, (s * w / 2, 0, z), (.03, d, .055), m, r=.01)
    col, r = fruta
    piel = mt(col, .38, variacion=.14, ruido=.1, escala=14, brillo=.2)
    nx, ny = int(w / (r * 1.9)), int(d / (r * 1.9))
    for capa in range(2):
        for i in range(nx - capa):
            for j in range(ny - capa):
                p = ((i - (nx - capa - 1) / 2) * r * 1.95 + random.uniform(-.01, .01),
                     (j - (ny - capa - 1) / 2) * r * 1.95, .1 + capa * r * 1.4)
                bola(c, p, r, piel, sub=2)
                if capa:
                    caja(c, (p[0], p[1], p[2] + r), (.014, .014, .035), madera('#4f7a2a'), r=.004)

def sandia(g, loc, r=.18):
    bola(g, loc, r, mt('#2f8f3f', .35, color2='#9ed35a', escala=13, variacion=.1, brillo=.3), (1.15, 1, .95))

def algodon(g, loc, color, s=1.0):
    k = ('algodon', color)
    if k not in E._cache:
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=.17)
        for v in bm.verts:
            f = 1 + .22 * abs(noise.noise(v.co * 14)) + .12 * noise.noise(v.co * 31)
            v.co *= f; v.co.z *= 1.18
        E._cache[k] = de_bmesh('algodon', bm)
    x, y, z = loc
    barra(g, (x, y, z), (x, y, z + .34 * s), .014, mt('#f6e6c4', .8), 6)
    obj('algodon', E._cache[k], mt(color, 1.0, variacion=.05, relieve=.8, escala_relieve=45, emision=color, fuerza=.12), g, (x, y, z + .44 * s), (0, 0, random.random() * 6), (s,) * 3)

def oso(g, loc, color, s=1.0, ang=0.0, conejo=False):
    o = obj('peluche', None, padre=g, loc=loc, rot=(0, 0, ang), esc=(s,) * 3)
    p = mt(color, .98, variacion=.05, ruido=.12, escala=18, relieve=.9, escala_relieve=60)
    cl = mt('#ffe9c9', .95, relieve=.6, escala_relieve=60)
    negro = mt('#1d1420', .15, variacion=0, brillo=.8)
    bola(o, (0, 0, .15), .14, p, (1, .85, 1.1))
    bola(o, (0, -.1, .14), .085, cl, (1, .45, 1.15))
    bola(o, (0, -.01, .4), .135, p)
    bola(o, (0, -.125, .37), .062, cl, (1.15, .8, .85))
    bola(o, (0, -.18, .39), .023, negro, sub=1)
    for sx in (-1, 1):
        bola(o, (sx * .05, -.128, .44), .021, negro, sub=1)
        if conejo:
            bola(o, (sx * .065, .01, .6), .045, p, (1, .6, 3), rot=(0, sx * .22, 0))
            bola(o, (sx * .066, -.017, .6), .025, mt('#ff9ab8', .9), (1, .4, 3.6), rot=(0, sx * .22, 0))
        else:
            bola(o, (sx * .11, 0, .51), .057, p, (1, .65, 1))
            bola(o, (sx * .11, -.035, .51), .03, cl, (1, .5, 1))
        bola(o, (sx * .15, -.05, .2), .055, p, (.9, .9, 1.6), rot=(0, -sx * .5, 0))
        bola(o, (sx * .1, -.13, .055), .064, p, (1, 1.25, .9))
        bola(o, (sx * .1, -.205, .055), .036, cl, (1, .35, 1), 1)
    for sx in (-1, 1):   # lazo
        cil(o, (sx * .04, -.125, .275), .012, .075, pintura('#e8324f'), .04, n=8, rot=(0, sx * pi / 2, 0))

def puesto(color='#f0476b', genero='fruta', nombre='puesto'):
    g = obj(nombre, None)
    m = madera('#c07a42'); post = madera('#8a5230')
    yc = -.18
    caja(g, (0, yc, .45), (2.05, .82, .86), madera('#a2663a'), r=.03)
    for i in range(11):   # tablas del frente
        caja(g, (-.93 + i * .186, yc - .42, .45), (.172, .05, .82), m, r=.015)
    for z in (.1, .8):
        caja(g, (0, yc - .45, z), (2.1, .04, .08), madera('#7a4526'), r=.012)
    caja(g, (0, yc, .93), (2.26, 1.0, .1), madera('#e0b075'), r=.035)
    for x in (-1.12, 1.12):
        barra(g, (x, -.64, 0), (x, -.64, 2.08), .045, post)
        barra(g, (x, .5, 0), (x, .5, 2.55), .045, post)
        for z in (.5, 1.25, 1.75):
            toro(g, (x, -.64, z), .05, .014, laton(), 12, rot=(pi / 2, 0, 0))
    toldo(g, color)
    # trasera con balda
    for i in range(12):
        caja(g, (-1.02 + i * .186, .48, 1.25), (.176, .05, .55), madera('#9a5f38'), r=.012)
    caja(g, (0, .42, 1.5), (2.2, .2, .05), madera('#e0b075'), r=.015)
    zm = .98
    if genero == 'fruta':
        for x, f in ((-.7, ('#ff8a1e', .075)), (0, ('#e4323a', .072)), (.7, ('#ffd329', .066))):
            cajon(g, (x, yc - .1, zm + .02), f, .64, .5, .3)
        for x, f in ((-.72, ('#7cc23a', .072)), (.05, ('#8f3f97', .05))):
            cajon(g, (x, yc - .72, .2), f, .6, .4, .42)
        for p in ((.65, yc - .68, .17), (.98, yc - .6, .16), (.83, yc - .88, .15)):
            sandia(g, p, .17)
        for x in (-.75, -.35, .35, .75):
            sandia(g, (x, .4, 1.66), .12)
        for x in (-.88, .88):   # racimos de plátanos
            barra(g, (x, -.56, 2.0), (x, -.56, 1.86), .01, post, 5)
            for k in range(5):
                a = k * .6 - 1.2
                tubo(g, [(x, -.56, 1.86), (x + .09 * sin(a), -.58, 1.78), (x + .11 * sin(a), -.6, 1.68)], .028, mt('#ffd62e', .45, variacion=.1))
    elif genero == 'algodon':
        cil(g, (.62, yc, 1.1), .3, .24, pintura('#1fa3b8'), .4, n=28)
        toro(g, (.62, yc, 1.23), .39, .03, laton(), 32, rot=(pi / 2, 0, 0))
        cil(g, (.62, yc, 1.16), .11, .24, mt('#c9d2da', .25, metalico=1), n=16)
        bola(g, (.62, yc, 1.31), .18, mt('#ffb3d1', 1.0, emision='#ffb3d1', fuerza=.15, relieve=.8, escala_relieve=45), (1.5, 1.3, .55))
        caja(g, (-.35, yc - .1, 1.03), (1.15, .25, .1), madera('#a2663a'), r=.02)
        for i, x in enumerate((-.82, -.5, -.18, .14)):
            algodon(g, (x, yc - .1, 1.02), ('#ff8fc0', '#8fd8ff')[i % 2], 1.05 if i % 2 else 1.15)
        for i, x in enumerate((-.8, -.35, .1, .55, .9)):
            algodon(g, (x, .4, 1.45), ('#fff0b0', '#ff8fc0', '#c7a6ff')[i % 3], .8)
        for x, c in ((-.85, '#ff8fc0'), (.85, '#8fd8ff')):
            algodon(g, (x, yc - .68, .05), c, 1.2)
            cil(g, (x, yc - .68, .09), .1, .18, pintura('#fff1da'), .13, n=16)
    else:
        for x, c, s, cj in ((-.78, '#b9773f', 1.05, False), (-.27, '#ff8fb0', .95, True), (.25, '#f4d9a8', 1.15, False), (.78, '#6fc3ea', 1.0, False)):
            oso(g, (x, yc - .14, zm), c, s * 1.25, random.uniform(-.2, .2), cj)
        for x, c, cj in ((-.65, '#fff4df', True), (0, '#a875d8', False), (.65, '#ffb62e', False)):
            oso(g, (x, .38, 1.52), c, .95, 0, cj)
        oso(g, (-.62, yc - .7, 0), '#8ed06a', 1.45, -.25)
        oso(g, (.7, yc - .7, 0), '#c98a52', 1.65, .25)
        for x, c in ((-.9, '#ffd23f'), (.9, '#ff7a8a')):
            barra(g, (x, -.62, 2.0), (x, -.62, 1.82), .008, post, 5)
            oso(g, (x, -.62, 1.52), c, .55)
    return g

# ---------- banderines y guirnaldas ----------
COLORES = ('#f0476b', '#ffc62e', '#1fa3d6', '#fff4df', '#62c24a', '#ff7a2f')

def catenaria(a, b, caida, n=28):
    a, b = Vector(a), Vector(b)
    return [a.lerp(b, i / n) - Vector((0, 0, caida * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]

def _en_curva(pts, t):
    f = t * (len(pts) - 1); i = min(int(f), len(pts) - 2)
    return pts[i].lerp(pts[i + 1], f - i)

def banderines(g, a, b, caida=.45, paso=.4, desfase=0):
    """Cuerda con triángulos de tela que cuelgan a plomo, con algo de vuelo."""
    pts = catenaria(a, b, caida)
    tubo(g, pts, .011, mt('#f4ecd8', .9))
    largo = (Vector(b) - Vector(a)).length
    n = int(largo / paso)
    d = Vector(b) - Vector(a); hor = Vector((d.x, d.y, 0)).normalized(); nor = Vector((-hor.y, hor.x, 0))
    for i in range(n):
        p0, p1 = _en_curva(pts, (i + .1) / n), _en_curva(pts, (i + .84) / n)
        largo_t = .42; fase = random.uniform(0, 6); vuelo = random.uniform(-.07, .07)
        filas, cols = 5, 4
        vs = []
        for j in range(filas + 1):
            v = j / filas
            for k in range(cols + 1):
                u = .5 + (k / cols - .5) * (1 - v * .96)
                p = p0.lerp(p1, u) + Vector((0, 0, -largo_t * v))
                p += nor * (vuelo * v * v + .022 * sin(fase + v * 4 + u * 5) * v) + hor * (vuelo * .4 * v)
                vs.append(tuple(p))
        q = cols + 1
        fs = [(j * q + k, (j + 1) * q + k, (j + 1) * q + k + 1, j * q + k + 1) for j in range(filas) for k in range(cols)]
        obj('banderin', de_datos('banderin', vs, fs, tela(COLORES[(i + desfase) % 6])), None, g)

def guirnalda(g, a, b, caida=.4, paso=.42):
    """Cable con bombillas cálidas."""
    pts = catenaria(a, b, caida)
    tubo(g, pts, .012, mt('#2f3a36', .6))
    n = max(2, int((Vector(b) - Vector(a)).length / paso))
    for i in range(n):
        p = _en_curva(pts, (i + .5) / n)
        cil(g, p - Vector((0, 0, .035)), .028, .06, hierro(), n=8)
        bola(g, p - Vector((0, 0, .1)), .052, foco(), (1, 1, 1.25), 1)

def poste(g, x, y, h):
    caja(g, (x, y, .09), (.3, .3, .18), piedra('#d9bd8c'), r=.05)
    barra(g, (x, y, 0), (x, y, h), .055, madera('#8a5230'), 10)
    for i in range(3):
        cil(g, (x, y, .55 + i * .5), .064, .2, pintura(('#e8324f', '#fff1da', '#e8324f')[i]), n=12)
    toro(g, (x, y, h - .06), .07, .022, laton(), 16, rot=(pi / 2, 0, 0))
    bola(g, (x, y, h + .08), .11, laton())

# Postes (x, z, altura) en coordenadas three, dentro de la plaza, y punto alto del quiosco.
POSTES = ((-2.35, .2, 2.9), (3.05, .1, 2.9), (3.25, 3.3, 3.2), (-2.6, 3.45, 3.2))
CIMA = (.2, 4.0, .5)

def adornos_plaza():
    g = obj('adornos_plaza', None)
    top = []
    for x, z, h in POSTES:
        p = C.P(x, SUELO, z)
        s = obj('poste', None, padre=g, loc=(p.x, p.y, SUELO))
        poste(s, 0, 0, h)
        top.append(Vector((p.x, p.y, SUELO + h)))
    cima = C.P(*CIMA)
    for i, t in enumerate(top):
        banderines(g, t, cima, .42, desfase=i * 2)
    # guirnaldas cerrando la plaza
    for i in range(4):
        guirnalda(g, top[i] - Vector((0, 0, .1)), top[(i + 1) % 4] - Vector((0, 0, .1)), .5)
    return g

# ---------- colocación ----------
def colocar_feria():
    """Noria, tiovivo, puestos y adornos con las posiciones de mundo.js. Devuelve el vacío padre."""
    _caballo.clear()
    random.seed(23)
    g = obj('feria', None)
    poner(noria(), 12.2, -9.2, -.12, 1.02, g)
    poner(tiovivo(), 5.6, -9.1, 0, 1, g)
    poner(puesto('#ff7a2f', 'fruta', 'puesto_fruta'), 4.9, .2, -.35, 1, g)
    poner(puesto('#e8324f', 'peluches', 'puesto_peluches'), 8, -1.9, -.1, .9, g)
    poner(puesto('#1fa3d6', 'algodon', 'puesto_algodon'), 1.5, -8.6, .15, 1, g)
    a = adornos_plaza(); a.parent = g
    return g

# ---------- tablero y comprobación ----------
_CAMINO = [(-11, 6.9), (-5.5, 7.5), (-1, 6), (4, 7.2), (10, 6.6), (13.2, 2.9), (10.8, -.6), (12.2, -4.4), (7.5, -6.2),
           (2.6, -4.3), (-2.6, -5.9), (-8, -4.6), (-12.3, -5), (-13.6, -1), (-10.6, 2.1), (-13.9, 4.6)]

def sitios():
    """Las 30 casillas de mundo.js: [(x, z, ángulo)] en coordenadas three."""
    P = _CAMINO; n = len(P)
    def punto(t):
        f = (t % 1) * n; i = int(f); w = f - i
        p0, p1, p2, p3 = (Vector(P[(i + k - 1) % n]) for k in range(4))
        m1, m2 = (p2 - p0) * .5, (p3 - p1) * .5
        return p1 + m1 * w + (p2 * 3 - p1 * 3 - m1 * 2 - m2) * w * w + (p1 * 2 - p2 * 2 + m1 + m2) * w ** 3
    N = 800
    pts = [punto(i / N) for i in range(N + 1)]
    ac = [0]
    for a, b in zip(pts, pts[1:]):
        ac.append(ac[-1] + (b - a).length)
    def en(u):
        s = (u % 1) * ac[-1]
        i = next(i for i in range(N) if ac[i + 1] >= s)
        return pts[i].lerp(pts[i + 1], (s - ac[i]) / (ac[i + 1] - ac[i]))
    res = []
    for k in range(30):
        u = .985 + k / 30
        p = en(u); t = en(u + .001) - en(u - .001)
        res.append((p.x, p.y, math.atan2(-t.y, t.x)))
    return res

def casillas_tapadas(n=9):
    """Lanza rayos desde la cámara a la cara de cada casilla. Devuelve {casilla: {objetos que la tapan}}.
    Usar antes de añadir el suelo y las casillas a la escena."""
    sc = bpy.context.scene
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    cam = C.P(3, 49, 56)
    res = {}
    for k, (x, z, a) in enumerate(sitios()):
        for i in range(n):
            for j in range(n):
                u, v = (i / (n - 1) - .5) * 1.64, (j / (n - 1) - .5) * 1.64
                p = C.P(x + u * cos(a) + v * sin(a), .9, z - u * sin(a) + v * cos(a))
                d = p - cam
                hay, _, _, _, o, _ = sc.ray_cast(dg, cam, d.normalized(), distance=d.length - .02)
                if hay:
                    while o.parent and o.parent.name not in ('edificios', 'feria', 'adornos_plaza'):
                        o = o.parent
                    res.setdefault(k, set()).add(o.name)
    return res
