"""Las 30 casillas: azulejo esmaltado con bisel, marco de piedra y símbolo en relieve.
colocar_casillas() -> vacío padre. La cara de la casilla queda en y≈0,9 (como en mundo.js)."""
import math
from comun import *
import bmesh
from mathutils import Vector, geometry
from terreno import sitio

CAS = {'salida': ('#ffffff', '#f0476b'), 'monedas': ('#ffcf3f', '#e39a12'), 'pierde': ('#e5484d', '#a82a35'),
       'batalla': ('#8b4fd0', '#5f2f9c'), 'avanza': ('#55c35a', '#2f8f3c'), 'retrocede': ('#ff8a3c', '#c95c14'),
       'sorpresa': ('#2fb4d6', '#177f9e'), 'nada': ('#fff4df', '#d9bf94')}
_T = ['nada', 'monedas', 'batalla', 'pierde', 'monedas', 'avanza', 'retrocede', 'batalla', 'monedas', 'sorpresa']
ORDEN = ['salida'] + [_T[i % 10] for i in range(1, 30)]
Y0 = .55          # base del marco (three)

# ---------- formas 2D extruidas con bisel ----------
def _normales(p):
    n = len(p); area = sum(p[i][0] * p[(i + 1) % n][1] - p[(i + 1) % n][0] * p[i][1] for i in range(n))
    if area < 0: p = p[::-1]
    sal = []
    for i in range(n):
        a, b, c = Vector(p[i - 1]), Vector(p[i]), Vector(p[(i + 1) % n])
        e1, e2 = (b - a).normalized(), (c - b).normalized()
        n1, n2 = Vector((e1.y, -e1.x)), Vector((e2.y, -e2.x))
        m = n1 + n2
        m = m / max(.6, 1 + n1.dot(n2)) if m.length > 1e-6 else n1
        sal.append(m)
    return p, sal

def prisma(poli, z0, z1, mat, padre, bisel=.03, seg=3, crece=0, loc=(0, 0), giro=0):
    """Polígono extruido con el canto superior redondeado. crece: engorda el contorno."""
    poli, nor = _normales([tuple(v) for v in poli])
    n = len(poli)
    bisel = min(bisel, z1 - z0)
    anillos = [(crece, z0), (crece, z1 - bisel)]
    for k in range(1, seg + 1):
        a = k / seg * math.pi / 2
        anillos.append((crece - bisel * (1 - math.cos(a)), z1 - bisel + bisel * math.sin(a)))
    V = [(p[0] + m.x * o, p[1] + m.y * o, z) for o, z in anillos for p, m in zip(poli, nor)]
    F = []
    for r in range(len(anillos) - 1):
        for i in range(n):
            j = (i + 1) % n
            F.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    top = (len(anillos) - 1) * n
    tri = geometry.tessellate_polygon([[Vector(V[top + i]) for i in range(n)]])
    for t in tri:
        a, b, c = (Vector(V[top + i]) for i in t)
        F.append(tuple(top + i for i in (t if (b - a).cross(c - a).z > 0 else t[::-1])))
    me = de_datos('prisma', V, F, mat)
    return obj('prisma', me, padre=padre, loc=(loc[0], loc[1], 0), rot=(0, 0, giro))

def redondo(ancho, alto, r, n=5):
    p = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
        for k in range(n + 1):
            a = (a0 + k / n) * math.pi / 2
            p.append((cx * (ancho / 2 - r) + r * math.cos(a), cy * (alto / 2 - r) + r * math.sin(a)))
    return p

def circulo(r, n=32, c=(0, 0)):
    return [(c[0] + r * math.cos(i / n * 2 * math.pi), c[1] + r * math.sin(i / n * 2 * math.pi)) for i in range(n)]

def trazo(linea, w, n=6):
    """Contorno de una línea gruesa con extremos redondos."""
    L = [Vector(p) for p in linea]; r = w / 2
    def lado(L):
        sal = []
        for i, p in enumerate(L):
            d1 = (p - L[i - 1]).normalized() if i else (L[1] - L[0]).normalized()
            d2 = (L[i + 1] - p).normalized() if i < len(L) - 1 else d1
            n1, n2 = Vector((d1.y, -d1.x)), Vector((d2.y, -d2.x))
            sal.append(p + (n1 + n2) / max(.5, 1 + n1.dot(n2)) * r)
        d = (L[-1] - L[-2]).normalized(); a0 = math.atan2(-d.x, d.y)
        for k in range(1, n):
            a = a0 + math.pi * k / n
            sal.append(L[-1] + Vector((math.cos(a), math.sin(a))) * r)
        return sal
    return [tuple(v) for v in lado(L) + lado(L[::-1])]

# ---------- materiales ----------
def _mats():
    M = {}
    M['marco'] = material('marco', '#fff2d6', .6, ruido=.08, escala=6, relieve=.25, escala_relieve=18, variacion=.03)
    for t, (c, b) in CAS.items():
        M[t] = material('esm_' + t, c, .28, brillo=.25, variacion=.02, ruido=.05, escala=2.2)
        M[t + '_b'] = material('esm_' + t + '_b', b, .3, brillo=.25, variacion=.02, ruido=.05)
    M['blanco'] = material('simb_blanco', '#fffdf6', .35, brillo=.3, variacion=0, ruido=.02, emision='#fffdf6', fuerza=.06)
    M['oro'] = material('oro', '#ffb70f', .28, metalico=.75, variacion=0, ruido=.04, emision='#ff9d00', fuerza=.08)
    M['oro_claro'] = material('oro_claro', '#ffe368', .25, metalico=.6, variacion=0, ruido=.03, emision='#ffc800', fuerza=.1)
    M['acero'] = material('acero', '#eef4ff', .22, metalico=.65, variacion=0, ruido=.03, emision='#dfe8ff', fuerza=.12)
    M['cuero'] = material('cuero', '#7a3f24', .6)
    M['rojo'] = material('simb_rojo', '#d92f45', .35, brillo=.3, variacion=0)
    M['negro'] = material('simb_negro', '#3a2d38', .4, variacion=0)
    return M

# ---------- símbolos (z desde la cara del azulejo) ----------
Z = .345
def _con_borde(poli, g, M, borde, mat=None, alto=.085, **kw):
    """Símbolo blanco sobre una sombra del color oscuro."""
    prisma(poli, Z - .005, Z + .028, M[borde], g, bisel=.015, crece=.055, **kw)
    prisma(poli, Z, Z + alto, mat or M['blanco'], g, bisel=.035, **kw)

def s_monedas(g, M):
    def moneda(x, y, r, z):
        prisma(circulo(r, 36, (x, y)), z, z + .075, M['oro'], g, bisel=.025)
        prisma(circulo(r * .74, 32, (x, y)), z + .06, z + .09, M['oro_claro'], g, bisel=.015)
        # cordoncillo del canto
        for k in range(24):
            a = k / 24 * 2 * math.pi
            bola(g, (x + r * .865 * math.cos(a), y + r * .865 * math.sin(a), z + .072), r * .052, M['oro_claro'], sub=1)
    prisma(circulo(.5, 40), Z - .005, Z + .025, M['monedas_b'], g, bisel=.012)
    moneda(-.04, .03, .45, Z + .02)
    a, b = .065, .22
    mas = [(a, -b), (a, -a), (b, -a), (b, a), (a, a), (a, b), (-a, b), (-a, a), (-b, a), (-b, -a), (-a, -a), (-a, -b)]
    prisma(mas, Z + .1, Z + .16, M['blanco'], g, bisel=.025, loc=(-.04, .03))
    moneda(.3, -.29, .22, Z + .07)

def s_pierde(g, M):
    prisma(circulo(.5, 40), Z - .005, Z + .035, M['pierde_b'], g, bisel=.015)
    prisma(circulo(.445, 40), Z, Z + .07, M['blanco'], g, bisel=.03)
    prisma(trazo([(-.23, 0), (.23, 0)], .17), Z + .06, Z + .125, M['rojo'], g, bisel=.04)

def s_batalla(g, M):
    hoja = [(-.105, -.2), (.105, -.2), (.105, .4), (0, .57), (-.105, .4)]
    for k, s in enumerate((1, -1)):
        a = s * .72; dz = k * .045
        def pieza(poli, mat, z0, z1, b=.025, crece=0):
            prisma(poli, z0 + dz, z1 + dz, mat, g, bisel=b, giro=a, crece=crece, loc=(0, .02))
        pieza(hoja, M['batalla_b'], Z - .005, Z + .02, .012, .045)
        pieza(hoja, M['acero'], Z, Z + .07, .045)
        pieza(trazo([(0, -.16), (0, .36)], .03), M['blanco'], Z + .05, Z + .082, .012)
        pieza(trazo([(-.17, -.22), (.17, -.22)], .1), M['oro'], Z + .02, Z + .11, .035)
        prisma(trazo([(0, -.27), (0, -.41)], .085), Z + dz, Z + .085 + dz, M['cuero'], g, bisel=.03, giro=a, loc=(0, .02))
        prisma(circulo(.075, 16, (0, -.47)), Z + dz, Z + .11 + dz, M['oro'], g, bisel=.05, giro=a, loc=(0, .02))

def _flechas(g, M, borde, sentido):
    for x in (-.22, .22):
        pts = [(x + sentido * dx, y) for dx, y in ((-.14, .33), (.13, 0), (-.14, -.33))]
        _con_borde(trazo(pts, .17), g, M, borde, alto=.095)

def s_avanza(g, M): _flechas(g, M, 'avanza_b', 1)
def s_retrocede(g, M): _flechas(g, M, 'retrocede_b', -1)

def s_sorpresa(g, M):
    arco = [(.25 * math.cos(a), .17 + .23 * math.sin(a)) for a in [math.radians(170 - 215 * k / 14) for k in range(15)]]
    arco += [(.04, -.1), (0, -.16), (0, -.2)]
    _con_borde(trazo(arco, .18), g, M, 'sorpresa_b', alto=.11)
    _con_borde(circulo(.115, 24, (0, -.42)), g, M, 'sorpresa_b', alto=.11)
    for x, y, r in ((-.43, -.25, .1), (.42, -.08, .075), (.4, -.4, .055)):
        est = [((r if i % 2 == 0 else r * .36) * math.cos(i / 8 * 2 * math.pi) + x,
                (r if i % 2 == 0 else r * .36) * math.sin(i / 8 * 2 * math.pi) + y) for i in range(8)]
        prisma(est, Z, Z + .05, M['oro_claro'], g, bisel=.015)

def s_nada(g, M):
    # roseta de azulejo, discreta
    for k in range(8):
        a = k * math.pi / 4
        prisma(trazo([(.11, 0), (.25 if k % 2 == 0 else .2, 0)], .1), Z - .005, Z + .025, M['nada_b'], g, bisel=.018, giro=a)
    prisma(circulo(.075, 20), Z, Z + .045, M['marco'], g, bisel=.03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            prisma(circulo(.055, 12, (sx * .47, sy * .47)), Z - .005, Z + .022, M['nada_b'], g, bisel=.015)

def texto(g, cadena, tam, loc, mat, extr=.03, grueso=.012):
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = cadena; cu.size = tam
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    cu.extrude = extr; cu.offset = grueso; cu.bevel_depth = .007; cu.bevel_resolution = 1
    cu.materials.append(mat)
    return obj('texto', cu, None, g, loc=loc)

def s_salida(g, M):
    for s in (-1, 1):       # franjas a cuadros
        for i in range(8):
            for j in range(2):
                m = M['rojo'] if (i + j) % 2 == 0 else M['blanco']
                caja(g, (-.49 + i * .14, s * .47 - .055 + j * .11, Z + .012), (.14, .11, .035), m, r=.008)
    texto(g, 'SALIDA', .33, (0, -.005, Z + .045), M['rojo'], extr=.04, grueso=.011)

SIMBOLOS = {k[2:]: v for k, v in dict(globals()).items() if k.startswith('s_')}

def una_casilla(t, padre, x, z, a, M):
    g = grupo('casilla_' + t, x, Y0, z, a, padre=padre)
    prisma(redondo(1.66, 1.66, .27), -.05, .22, M['marco'], g, bisel=.08)
    prisma(redondo(1.47, 1.47, .21), .17, .31, M[t + '_b'], g, bisel=.06)
    prisma(redondo(1.3, 1.3, .19), .25, Z, M[t], g, bisel=.06)
    # las flechas siguen el camino (+X local); el resto mira a la cámara
    s = obj('simbolo', None, padre=g, rot=(0, 0, 0 if t in ('avanza', 'retrocede') else -a))
    SIMBOLOS[t](s, M)
    s.scale = (1.08, 1.08, 1)
    return g

def _banderas_salida(padre, M):
    """Dos banderines a cuadros en las esquinas de atrás: bajos para no tapar nada."""
    (x, z), a = sitio(0)
    t = Vector((math.cos(a), -math.sin(a)))       # tangente en (x,z)
    n = Vector((-t.y, t.x))
    if n.y > 0: n = -n                            # lado de atrás (lejos de la cámara)
    palo = material('palo_salida', '#fffaf0', .5)
    for s in (-1, 1):
        p = Vector((x, z)) + n * 1.15 + t * s * 1.12
        cil(padre, P(p.x, 1.14, p.y), .065, 1.18, palo, n=12)
        bola(padre, P(p.x, 1.77, p.y), .12, M['oro'])
        cil(padre, P(p.x, .62, p.y), .19, .18, material('base_salida', '#d8cbb8', .8), n=16, bisel=.04)
        for i in range(5):
            for j in range(3):
                m = M['rojo'] if (i + j) % 2 == 0 else M['blanco']
                onda = math.sin(i * 1.3) * .06
                caja(padre, P(p.x + .12 + i * .14, 1.62 - j * .14 - i * .012, p.y + onda), (.145, .045, .145), m, r=.008)


def colocar_casillas():
    M = _mats()
    padre = grupo('casillas')
    for i, t in enumerate(ORDEN):
        (x, z), a = sitio(i)
        una_casilla(t, padre, x, z, a, M)
    _banderas_salida(padre, M)
    return padre
