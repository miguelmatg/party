"""Edificios del pueblo: casas, iglesia, molino, quiosco y fuente.
Ejes locales de cada edificio: fachada hacia -Y, Z arriba, origen en el suelo.
`colocar_edificios()` los pone donde los tiene mundo.js."""
import math, random
from math import pi, sin, cos
from mathutils import Vector, Matrix
import bmesh
import comun as C
from comun import obj, grupo, caja, cil, bola, tubo, de_datos, de_bmesh, m_caja

SUELO = .5  # altura (three) del suelo del pueblo
_cache = {}

# ---------- materiales ----------
def mt(color, rug=.7, **e):
    return C.material('ed', color, rug, **e)
def translucido(c, alfa, brillo):
    m = C.material('ed_agua', c, .06, variacion=0, ruido=.12, escala=9, emision=c, fuerza=brillo)
    m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = alfa
    return m
def estuco(c):   return mt(c, .92, variacion=.015, ruido=.07, escala=1.6, relieve=.45, escala_relieve=22)
def madera(c='#8a5230'): return mt(c, .6, variacion=.16, ruido=.14, escala=7, relieve=.25, escala_relieve=25)
def piedra(c='#e3cda3'): return mt(c, .85, variacion=.13, ruido=.12, escala=5, relieve=.5, escala_relieve=14)
def ladrillo():  return mt('#bd5a38', .85, variacion=.2, ruido=.1, escala=8, relieve=.4, escala_relieve=30)
def teja(c='#d8602f'): return mt(c, .55, variacion=.28, ruido=.14, escala=6, brillo=.15, relieve=.2, escala_relieve=30)
def hierro():    return mt('#2d2f38', .42, variacion=0, metalico=.6)
def laton():     return mt('#f0b840', .25, variacion=0, metalico=.9)
def pintura(c, rug=.45): return mt(c, rug, variacion=.05, ruido=.04, brillo=.15)
def luz(c='#ffd27a', f=3.0): return mt(c, .4, variacion=0, ruido=0, emision=c, fuerza=f)
def vidrio():    return mt('#3d6f94', .08, variacion=.12, ruido=.25, escala=3, brillo=.5)
def hoja(c='#4e9e3c'): return mt(c, .7, variacion=.22, ruido=.1, escala=9)

# ---------- mallas auxiliares ----------
def cara(padre, loc=(0, 0, 0), ang=0.0, nombre='cara'):
    """Vacío para decorar una pared: su -Y es la normal de la fachada."""
    return obj(nombre, None, padre=padre, loc=loc, rot=(0, 0, ang))

def m_prisma(pts, fondo, bisel=.015):
    """Polígono en XZ extruido en Y (centrado en y=0)."""
    k = ('prisma', tuple((round(x, 3), round(z, 3)) for x, z in pts), round(fondo, 3), bisel)
    if k not in _cache:
        bm = bmesh.new()
        vs = [bm.verts.new((x, -fondo / 2, z)) for x, z in pts]
        f = bm.faces.new(vs)
        r = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, fondo, 0), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bisel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bisel, segments=2, affect='EDGES', profile=.5, clamp_overlap=True)
        _cache[k] = de_bmesh('prisma', bm)
    return _cache[k]

def prisma(padre, loc, pts, fondo, mat, bisel=.015, rot=(0, 0, 0)):
    return obj('prisma', m_prisma(pts, fondo, bisel), mat, padre, loc, rot)

def pts_arco(w, h, n=12):
    """Contorno de hueco con arco de medio punto: ancho w, altura de jambas h."""
    r = w / 2
    return [(-r, 0), (r, 0)] + [(r * cos(pi * i / n), h + r * sin(pi * i / n)) for i in range(n + 1)]

def m_toro(R, r, n=28, m=8, arco=2 * pi):
    k = ('toro', round(R, 3), round(r, 3), n, round(arco, 3))
    if k not in _cache:
        cer = arco > 6.28
        nn = n if cer else n + 1
        v = [((R + r * cos(2 * pi * j / m)) * cos(arco * i / n), r * sin(2 * pi * j / m),
              (R + r * cos(2 * pi * j / m)) * sin(arco * i / n)) for i in range(nn) for j in range(m)]
        f = [(i * m + j, ((i + 1) % nn) * m + j, ((i + 1) % nn) * m + (j + 1) % m, i * m + (j + 1) % m)
             for i in range(n) for j in range(m)]
        _cache[k] = de_datos('toro', v, f)
    return _cache[k]

def toro(padre, loc, R, r, mat, n=28, arco=2 * pi, rot=(0, 0, 0)):
    """Toro en el plano XZ (de frente)."""
    return obj('toro', m_toro(R, r, n, 8, arco), mat, padre, loc, rot)

def m_torno(perfil, n=24):
    """Sólido de revolución: perfil [(radio, z), ...]."""
    k = ('torno', tuple(perfil), n)
    if k not in _cache:
        m = len(perfil)
        v = [(r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z) for i in range(n) for r, z in perfil]
        f = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + j + 1, i * m + j + 1)
             for i in range(n) for j in range(m - 1)]
        _cache[k] = de_datos('torno', v, f)
    return _cache[k]

def torno(padre, loc, perfil, mat, n=24, rot=(0, 0, 0), esc=(1, 1, 1)):
    return obj('torno', m_torno(perfil, n), mat, padre, loc, rot, esc)

def barra(padre, a, b, r, mat, n=8):
    """Cilindro fino entre dos puntos."""
    a, b = Vector(a), Vector(b); d = b - a
    o = obj('barra', C.m_cil(1, 1, 1, n), mat, padre, (a + b) / 2, esc=(r, r, d.length))
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return o

# ---------- teja árabe ----------
def m_teja(largo=.33, r0=.1, r1=.078, grueso=.026):
    """Teja cobija: medio tubo cónico, largo en +Y, lomo en +Z. El extremo bajo monta sobre la fila inferior."""
    k = ('teja', largo, r0, r1)
    if k not in _cache:
        n = 7; v = []
        for y, r, z in ((0, r0, .028), (largo, r1, -.004)):
            for rr in (r, r - grueso):
                v += [(-rr * cos(pi * i / n), y, rr * sin(pi * i / n) * .85 + z) for i in range(n + 1)]
        q = n + 1; f = []
        for i in range(n):
            f.append((i, i + 1, 2 * q + i + 1, 2 * q + i))                      # lomo
            f.append((q + i + 1, q + i, 3 * q + i, 3 * q + i + 1))              # intradós
            f.append((i + 1, i, q + i, q + i + 1))                              # boca baja
            f.append((2 * q + i, 2 * q + i + 1, 3 * q + i + 1, 3 * q + i))      # boca alta
        f += [(0, 2 * q, 3 * q, q), (n, q + n, 3 * q + n, 2 * q + n)]
        _cache[k] = de_datos('teja', v, f)
    return _cache[k]

def faldon(padre, esquinas, mat, paso=.215, fila=.25, base=True, malla=None):
    """Cubre de tejas un faldón plano. esquinas: alero izq, alero der, cumbre der, cumbre izq
    (cumbre der == cumbre izq para un faldón triangular)."""
    a, b, c, d = (Vector(p) for p in esquinas)
    u = (b - a).normalized()
    v = (d - a) - u * (d - a).dot(u)
    alto = v.length; v.normalize(); nor = u.cross(v)
    ancho = (b - a).length
    xd, xc = (d - a).dot(u), (c - a).dot(u)
    if base:
        pts = [a, b, c, d] if (c - d).length > 1e-4 else [a, b, c]
        vs = [p + nor * .01 for p in pts] + [p - nor * .05 for p in pts]
        m = len(pts)
        fs = [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [(i, i + m, (i + 1) % m + m, (i + 1) % m) for i in range(m)]
        obj('faldon', de_datos('faldon', vs, fs, mt('#93391f', .8, variacion=0), False), None, padre)
    rot = Matrix((u, v, nor)).transposed().to_euler()
    tm = malla or m_teja()
    largo = max(p.co.y for p in tm.vertices)
    nf = max(1, int(round((alto - largo * .6) / fila)) + 1)
    paso_f = (alto - largo * .85) / max(1, nf - 1)
    for j in range(nf):
        s = j * paso_f - .05
        t = max(0, min(1, (s + largo / 2) / alto))
        x0, x1 = xd * t, ancho + (xc - ancho) * t
        nc = max(1, int(round((x1 - x0) / paso)))
        for i in range(nc):
            x = x0 + (x1 - x0) * (i + .5) / nc
            p = a + u * (x + random.uniform(-.008, .008)) + v * (s + random.uniform(-.012, .012)) + nor * .012
            obj('teja', tm, mat, padre, p, rot)

def caballete(padre, p0, p1, mat, r=.1, largo=.27):
    """Fila de tejas grandes sobre una cumbrera o lima."""
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; n = max(1, int(d.length / largo + .5))
    v = d.normalized()
    u = v.cross(Vector((0, 0, 1))).normalized(); nor = u.cross(v)
    rot = Matrix((u, v, nor)).transposed().to_euler()
    for i in range(n):
        obj('cumbre', m_teja(round(d.length / n * 1.12, 3), r, r * .86, .03), mat, padre, p0 + d * i / n, rot)

def canecillos(padre, p0, p1, fuera, paso=.24, mat=None):
    """Cabezas de viga de madera bajo un alero de p0 a p1; fuera = vector de vuelo."""
    p0, p1, f = Vector(p0), Vector(p1), Vector(fuera)
    d = p1 - p0; n = max(2, int(d.length / paso))
    ang = math.atan2(f.y, f.x)
    for i in range(n + 1):
        p = p0 + d * (.04 + .92 * i / n) + f / 2
        caja(padre, p, (f.length, .075, .1), mat or madera('#7a4526'), r=.02, rot=(0, 0, ang))

def tejado_dos_aguas(padre, w, d, z, h, color, pared, eje='y', vuelo=.24, mat_viga=None):
    """Tejado a dos aguas sobre un cuerpo w×d que acaba en z. eje = dirección de la cumbrera."""
    g = cara(padre, (0, 0, 0), 0 if eje == 'y' else pi / 2, 'tejado')
    if eje == 'x':
        w, d = d, w
    mat = teja(color)
    hw, hd = w / 2, d / 2
    pend = h / hw
    xa, za = hw + vuelo, z - vuelo * pend + .06   # alero
    yf = hd + vuelo * .8
    zc = z + h + .06
    faldon(g, [(-xa, yf, za), (-xa, -yf, za), (0, -yf, zc), (0, yf, zc)], mat)
    faldon(g, [(xa, -yf, za), (xa, yf, za), (0, yf, zc), (0, -yf, zc)], mat)
    caballete(g, (0, -yf - .02, zc + .03), (0, yf - .02, zc + .03), mat)
    for s in (-1, 1):   # hastiales
        prisma(g, (0, s * (hd - .06), z - .02), [(-hw, 0), (hw, 0), (0, h)], .12, pared, bisel=0)
        for t in (-1, 1):   # tablas del borde del hastial
            barra(g, (t * xa, s * (yf - .06), za - .045), (0, s * (yf - .06), zc - .045), .045, mat_viga or madera('#7a4526'), 6)
        canecillos(g, (s * hw, -hd, z - .09), (s * hw, hd, z - .09), (s * vuelo * .8, 0, 0), mat=mat_viga)

# ---------- detalles de fachada (en coordenadas de una «cara») ----------
def contraventana(g, x, z, w, h, color, lado):
    """Hoja abierta de lamas; lado -1 izq, +1 der. Bisagra en x."""
    p = cara(g, (x, -.06, z), -lado * .22, 'contra')
    m = pintura(color)
    cx = lado * w / 2
    for dx in (-w / 2 + .025, w / 2 - .025):
        caja(p, (cx + dx, 0, 0), (.05, .055, h), m, r=.014)
    for dz in (-h / 2 + .03, 0, h / 2 - .03):
        caja(p, (cx, 0, dz), (w, .055, .055), m, r=.014)
    n = int(h / .075)
    for i in range(n):
        caja(p, (cx, .004, -h / 2 + (i + .5) * h / n), (w - .07, .022, .058), m, r=.007, rot=(.55, 0, 0))

def maceta(g, loc, s=1.0, flor='#e8283c'):
    x, y, z = loc
    torno(g, loc, ((0, 0), (.065, 0), (.095, .13), (.11, .135), (.11, .165), (.08, .165), (0, .15)),
          mt('#c9683c', .75, variacion=.15), 14, esc=(s, s, s))
    for i in range(9):
        a = i * 2.4; r = .075 * s * ((i % 3) / 3 + .4)
        bola(g, (x + r * cos(a), y + r * sin(a), z + (.19 + .02 * (i % 3)) * s), .065 * s, hoja(), (1, 1, .75), 1)
    for i in range(7):
        a = i * 2.4 + 1; r = .03 + .075 * (i % 2)
        cx, cy, cz = x + r * s * cos(a), y + r * s * sin(a), z + (.27 + .035 * (i % 3)) * s
        for k in range(3):
            bola(g, (cx + .025 * s * cos(k * 2.1), cy + .025 * s * sin(k * 2.1), cz), .036 * s, pintura(flor, .6), sub=1)

def ventana(g, x, z, color, w=.46, h=.56, flores=True, abierta=True, marco='#fffaf0', alfeizar=True):
    """Ventana centrada en (x, z)."""
    m = pintura(marco)
    caja(g, (x, -.005, z), (w, .05, h), vidrio(), r=.005)
    for dx in (-w / 2, w / 2):
        caja(g, (x + dx, -.035, z), (.065, .09, h + .06), m)
    for dz in (-h / 2, h / 2):
        caja(g, (x, -.035, z + dz), (w + .065, .09, .065), m)
    caja(g, (x, -.035, z), (.035, .05, h), m, r=.008)
    caja(g, (x, -.035, z + h * .12), (w, .05, .032), m, r=.008)
    for s in (-1, 1):   # visillo
        prisma(g, (x + s * w * .34, -.032, z - h * .05), [(-.06, h * .5), (.06, h * .5), (.06 * s + .01 * s, -h * .38), (0, -h * .2)], .006, mt('#fff3d8', .9), 0)
    caja(g, (x, -.06, z + h / 2 + .09), (w + .2, .13, .075), piedra(), r=.025)
    if alfeizar:
        caja(g, (x, -.09, z - h / 2 - .065), (w + .18, .2, .07), piedra(), r=.025)
    if abierta:
        for s in (-1, 1):
            contraventana(g, x + s * (w / 2 + .04), z, w / 2 + .04, h + .02, color, s)
    if flores:
        zz = z - h / 2 - .03
        caja(g, (x, -.16, zz + .03), (w + .06, .12, .1), mt('#b8603a', .8), r=.025)
        for i in range(11):
            xx = x - w / 2 + i * w / 10
            bola(g, (xx, -.17 + .03 * (i % 2), zz + .1), .058, hoja(), (1, 1, .8), 1)
            if i % 2 == 0:
                for k in range(4):
                    bola(g, (xx + .028 * cos(k * 1.6), -.2 + .02 * sin(k * 1.6), zz + .15 + .018 * (k % 2)), .032,
                         pintura(('#e8283c', '#ff5c8a')[i % 4 == 0], .6), sub=1)
        for i in (1, 4, 8):   # hojas colgantes
            for k in range(3):
                bola(g, (x - w / 2 + i * w / 10 + .02 * k, -.235, zz + .03 - .05 * k), .03, hoja('#5fae3f'), (1, .5, 1), 1)

def dovelas(g, x, z, r, mat, n=9, prof=.12, ancho=.14, y=-.035):
    """Arco de dovelas sueltas de radio interior r."""
    rm = r + ancho / 2
    for i in range(n):
        a = pi * (i + .5) / n
        caja(g, (x + rm * cos(a), y, z + rm * sin(a)), (ancho, prof, pi * rm / n * .93), mat, r=.022, rot=(0, -a, 0))

def puerta(g, x, color, w=.54, h=.72, marco=None, doble=False, z=0.0, aldaba=True):
    """Puerta de tablas con arco de medio punto, cerco de piedra, aldaba y peldaño."""
    marco = marco or piedra()
    prisma(g, (x, -.012, z), pts_arco(w, h), .05, mt('#4a2c22', .8), 0)
    n = max(4, int(w / .11)); r = w / 2
    for i in range(n):
        a, b = -r + i * w / n + .006, -r + (i + 1) * w / n - .006
        top = lambda xx: h + math.sqrt(max(0, r * r - xx * xx))
        prisma(g, (x, -.035, z), [(a, .02), (b, .02), (b, top(b) - .01), ((a + b) / 2, top((a + b) / 2) - .01), (a, top(a) - .01)],
               .045, pintura(color, .5), .007)
    for s in (-1, 1):
        k = 0; zz = 0
        while zz < h - .02:
            alto = min(.18, h - zz)
            caja(g, (x + s * (r + .07 + .012 * (k % 2)), -.035, z + zz + alto / 2), (.14 + .025 * (k % 2), .12, alto - .012), marco, r=.022)
            zz += alto; k += 1
    dovelas(g, x, z + h, r, marco, n=max(7, int(w * 12)))
    for hz in (.18, h * .85):   # herrajes
        for s in (-1, 1):
            caja(g, (x + s * r * .62, -.064, z + hz), (r * .7, .012, .035), hierro(), r=.005)
    if doble:
        caja(g, (x, -.062, z + (h + r) / 2), (.03, .02, h + r - .06), hierro(), r=.005)
    if aldaba:
        for s in ((-1, 1) if doble else (1,)):
            ax = x + (s * .1 if doble else w * .2)
            bola(g, (ax, -.07, z + h * .74), .038, laton())
            toro(g, (ax, -.085, z + h * .74 - .055), .05, .012, laton(), 20)
    caja(g, (x, -.16, z + .035), (w + .36, .3, .08), piedra('#cdbb99'), r=.03)

def farolillo(g, x, z):
    h = hierro()
    tubo(g, [(x, 0, z + .1), (x, -.1, z + .18), (x, -.19, z + .15), (x, -.2, z + .08)], .014, h)
    cil(g, (x, -.2, z + .06), .095, .06, h, .025, n=4, rot=(0, 0, pi / 4))
    cil(g, (x, -.2, z - .045), .045, .14, luz('#ffc860', 2.2), .068, n=4, rot=(0, 0, pi / 4))
    cil(g, (x, -.2, z - .13), .05, .03, h, n=4, rot=(0, 0, pi / 4))
    for i in range(4):
        a = i * pi / 2
        barra(g, (x + .045 * cos(a), -.2 + .045 * sin(a), z - .115), (x + .07 * cos(a), -.2 + .07 * sin(a), z + .03), .008, h, 5)

def balcon(g, x, z, w, color_flor='#e8283c'):
    """Losa con ménsulas, barandilla de hierro y geranios; z = suelo del balcón."""
    d = .36; h = hierro()
    caja(g, (x, -d / 2, z - .04), (w, d, .09), piedra(), r=.025)
    for s in (-1, 1):
        prisma(g, (x + s * (w / 2 - .14), 0, z - .085), [(-.04, 0), (.04, 0), (.04, -.2), (-.04, -.2)], .001, piedra(), 0)
        tubo(g, [(x + s * (w / 2 - .14), 0, z - .3), (x + s * (w / 2 - .14), -.1, z - .22), (x + s * (w / 2 - .14), -d + .07, z - .09)], .03, piedra())
    y = -d + .035
    def reja(p0, p1):
        p0, p1 = Vector(p0), Vector(p1); n = max(2, int((p1 - p0).length / .095))
        for zz, rr in ((.34, .022), (.05, .014)):
            barra(g, p0 + Vector((0, 0, zz)), p1 + Vector((0, 0, zz)), rr, h, 6)
        for i in range(n + 1):
            p = p0.lerp(p1, i / n)
            barra(g, p, p + Vector((0, 0, .34)), .011, h, 6)
            if i % 2 == 1:
                bola(g, p + Vector((0, 0, .19)), .022, h, sub=1)
    xa, xb = x - w / 2 + .035, x + w / 2 - .035
    reja((xa, y, z), (xb, y, z)); reja((xa, y, z), (xa, 0, z)); reja((xb, y, z), (xb, 0, z))
    for xx in (xa, xb):
        bola(g, (xx, y, z + .37), .034, laton())
    n = max(2, int(w / .36))
    for i in range(n):
        maceta(g, (x - w / 2 + (i + .5) * w / n, -d + .17, z), 1.0, color_flor if i % 2 == 0 else '#ff6f91')

def prenda(g, p, tipo, color, ang):
    """Ropa colgada del cordel en p (el borde de arriba)."""
    formas = {
        'camisa': [(-.09, -.31), (.09, -.31), (.09, -.12), (.17, -.15), (.2, -.07), (.09, 0), (.03, -.035), (-.03, -.035), (-.09, 0), (-.2, -.07), (-.17, -.15), (-.09, -.12)],
        'toalla': [(-.11, -.34), (.11, -.34), (.11, 0), (-.11, 0)],
        'pantalon': [(-.1, -.36), (-.02, -.36), (0, -.14), (.02, -.36), (.1, -.36), (.09, 0), (-.09, 0)],
        'calcetin': [(-.03, -.17), (.07, -.17), (.07, -.12), (.03, -.11), (.03, 0), (-.03, 0)]}
    m = mt(color, .9, variacion=.03)
    prisma(g, p, formas[tipo], .022, m, .006, rot=(.08, 0, ang))
    if tipo == 'toalla':
        for dz in (-.25, -.29):
            caja(g, (p[0], p[1], p[2] + dz), (.225, .03, .022), mt('#fffaf0', .9), r=.004, rot=(.08, 0, ang))
    for dx in (-.06, .06):
        if tipo != 'calcetin':
            caja(g, (p[0] + dx * cos(ang), p[1] + dx * sin(ang), p[2] + .015), (.022, .035, .06), madera('#d9a066'), r=.004)

def tendedero(g, a, b, comba=.1):
    a, b = Vector(a), Vector(b); d = b - a
    pts = [a.lerp(b, t / 16) - Vector((0, 0, comba * sin(pi * t / 16))) for t in range(17)]
    tubo(g, pts, .009, mt('#f4ecd8', .9))
    ang = math.atan2(d.y, d.x)
    for i, (t, tipo, col) in enumerate((('camisa', '#3fa7d6'), ('toalla', '#f25f5c'), ('calcetin', '#ffd23f'), ('calcetin', '#ffd23f'), ('pantalon', '#4d6cb0')) if False else
                                       ((.14, 'camisa', '#3fa7d6'), (.38, 'toalla', '#f25f5c'), (.56, 'calcetin', '#ffcf3f'), (.65, 'calcetin', '#ffcf3f'), (.84, 'pantalon', '#5673bd'))):
        p = a.lerp(b, t) - Vector((0, 0, comba * sin(pi * t)))
        prenda(g, p, tipo, col, ang)

def parche(g, x, z, w, h, base='#d9b384'):
    """Desconchón: revoco caído con ladrillo visto."""
    n = 11
    pts = [((w / 2) * cos(2 * pi * i / n) * random.uniform(.65, 1.25), (h / 2) * sin(2 * pi * i / n) * random.uniform(.65, 1.25)) for i in range(n)]
    prisma(g, (x, 0, z), pts, .016, mt(base, .95, relieve=.5), 0)
    filas = int(h / .075)
    for j in range(filas):
        zz = z - h / 2 + (j + .5) * .075
        q = math.sqrt(max(0, 1 - ((zz - z) / (h / 2)) ** 2))
        x0 = x - w / 2 * q * .75 + (.06 if j % 2 else 0); xx = x0
        while xx + .1 < x + w / 2 * q * .85:
            caja(g, (xx + .06, -.008, zz), (.115, .022, .062), ladrillo(), r=.01)
            xx += .128

def esquina_ladrillo(g, x, y, sx, z0, z1):
    """Ladrillo visto en una esquina (x, y); sx = signo hacia fuera en X. Fachada en -Y."""
    j = 0; z = z0
    while z + .08 <= z1:
        a, b = (.3, .16) if j % 2 else (.17, .28)
        falta = j > 5 and random.random() < .35 and z < z1 - .3
        if not falta:
            caja(g, (x - sx * (a / 2 - .018), y - .006, z + .04), (a, .045, .074), ladrillo(), r=.012)
            caja(g, (x + sx * .006, y + b / 2 - .02, z + .04), (.045, b, .074), ladrillo(), r=.012)
        z += .085; j += 1

def zocalo(g, w, d, color, alto=.22):
    for x, y, ang, largo in ((0, -d / 2, 0, w), (0, d / 2, pi, w), (w / 2, 0, pi / 2, d), (-w / 2, 0, -pi / 2, d)):
        f = cara(g, (x, y, 0), ang)
        xx = -largo / 2
        while xx < largo / 2 - .02:
            a = min(random.uniform(.2, .36), largo / 2 - xx)
            caja(f, (xx + a / 2, -.01, alto / 2), (a - .015, .07, alto * random.uniform(.88, 1.08)), piedra(color), r=.028)
            xx += a

def chimenea(g, x, y, z0, z1, color):
    z = z0; j = 0
    while z < z1:
        for i in (-1, 1):
            caja(g, (x + i * .082 + (.02 if j % 2 else -.02) * 0, y, z + .038), (.155, .33, .072), ladrillo(), r=.01)
        z += .08; j += 1
    caja(g, (x, y, z + .02), (.44, .44, .06), piedra(), r=.015)
    for s in (-1, 1):
        for dx in (-.14, .14):
            caja(g, (x + dx, y + s * .14, z + .11), (.06, .06, .13), ladrillo(), r=.01)
    for s in (-1, 1):
        faldon(g, [(x + s * .25, y - s * .25, z + .17), (x + s * .25, y + s * .25, z + .17), (x, y + s * .25, z + .31), (x, y - s * .25, z + .31)], teja(color), paso=.125, fila=.14, malla=m_teja(.17, .062, .052, .016))
    caballete(g, (x, y - .26, z + .33), (x, y + .24, z + .33), teja(color), r=.055, largo=.16)

def buganvilla(g, x0, x1, zt, n=260):
    """Enredadera florida que trepa por x0 y se derrama hacia x1 a la altura zt."""
    tubo(g, [(x0, -.04, 0), (x0 + .05, -.05, zt * .4), (x0 - .02, -.05, zt * .75), (x0 + .1, -.06, zt), (x1, -.06, zt + .05)], .025, madera('#6b4a30'))
    for i in range(n):
        if i % 3:
            t = random.random(); x = x0 + (x1 - x0) * t; z = zt + random.gauss(.02, .1) - .12 * t * random.random()
        else:
            x = x0 + random.gauss(0, .08); z = random.uniform(.35, zt)
        y = -.08 - random.random() * .1
        if random.random() < .55:
            for k in range(2):
                bola(g, (x + .03 * k, y - .02, z + .02 * k), .036, pintura(('#d6249f', '#f0479f')[i % 2], .65), (1, .7, 1), 1)
        else:
            bola(g, (x, y, z), .055, hoja('#3f8f36'), (1, .6, .8), 1, rot=(random.random(), random.random(), 0))

# ---------- casas ----------
def casa(w=2.2, h=2.0, d=2.0, pared='#fff4df', color_teja='#d8602f', color_puerta='#2f7fb8', contra=None,
         eje='y', estilo=0, nombre='casa'):
    """Casa de pueblo. `estilo` (0-4) decide balcón, tendedero, buganvilla, etc."""
    g = obj(nombre, None)
    m = estuco(pared); contra = contra or color_puerta
    caja(g, (0, 0, h / 2), (w, d, h), m, r=.06)
    zocalo(g, w, d, ('#cfae82', '#b9a189', '#d9b98c', '#c79a76', '#b7ab99')[estilo])
    ht = w * .34 if eje == 'y' else d * .38
    tejado_dos_aguas(g, w, d, h, ht, color_teja, m, eje)
    f = cara(g, (0, -d / 2, 0), 0)
    der = cara(g, (w / 2, 0, 0), pi / 2); izq = cara(g, (-w / 2, 0, 0), -pi / 2)
    alto = h > 2.5
    xp = (-w * .22, 0, -w * .24, -w * .2, w * .22)[estilo]
    puerta(f, xp, color_puerta)
    farolillo(f, xp + (.47 if xp <= 0 else -.47), 1.08)
    # planta baja
    if estilo == 1:
        for s in (-1, 1):
            ventana(f, s * .68, .82, contra, w=.34, h=.5)
    else:
        ventana(f, -xp if xp else .6, .82 if alto else .9, contra)
    if alto:
        if estilo in (0, 2):
            zb = 1.62 if estilo == 0 else 1.56
            ancho = w - .35 if estilo == 0 else 1.1
            xb = 0 if estilo == 0 else -.35
            for xx in ((-.42, .45) if estilo == 0 else (-.35,)):
                ventana(f, xx, zb + .5, contra, w=.4, h=.82, flores=False, alfeizar=False)
            balcon(f, xb, zb, ancho)
            if estilo == 2:
                ventana(f, .62, 2.1, contra, w=.38, h=.52)
    if eje == 'y':   # óculo o ventanuco en el hastial
        cil(f, (0, -.02, h + ht * .3), .15, .04, vidrio(), n=20, rot=(pi / 2, 0, 0))
        toro(f, (0, -.04, h + ht * .3), .17, .038, piedra())
        for a in (0, pi / 2):
            caja(f, (0, -.045, h + ht * .3), (.31, .02, .025), pintura('#fffaf0'), r=.005, rot=(0, a, 0))
    # laterales
    for lat, s in ((der, 1), (izq, -1)):
        ventana(lat, -.1 * s, .95, contra, w=.4, h=.5, flores=(estilo != 1))
        if alto:
            ventana(lat, .1 * s, 2.25, contra, w=.4, h=.5, flores=False)
    # ladrillo en las esquinas y desconchones
    for s in (-1, 1):
        esquina_ladrillo(g, s * w / 2, -d / 2, s, .24, h - .14 if (estilo + (s > 0)) % 2 == 0 else h * .55)
    parche(f, (.72, -.3, .66, .62, -.68)[estilo], (h - .38, h - .28, 1.25, h - .3, h - .42)[estilo], .6, .4)
    parche(der, .55, .5, .52, .36)
    parche(izq, -.5, h * .68, .56, .38)
    chimenea(g, w * .27 * (1 if estilo % 2 == 0 else -1), d * .12, h + ht * .35, h + ht + .22, color_teja)
    # adornos propios
    if estilo in (1, 3):   # tendedero a un lado
        s = -1 if estilo == 1 else 1
        x1 = s * (w / 2 + .95)
        cil(g, (x1, -d / 2 + .25, .72), .035, 1.44, madera(), .028)
        bola(g, (x1, -d / 2 + .25, 1.46), .055, laton())
        tendedero(g, (s * (w / 2), -d / 2 + .1, 1.42), (x1, -d / 2 + .25, 1.4))
    if estilo == 1:
        buganvilla(f, w / 2 - .12, -.35, 1.55)
    if estilo == 4:
        buganvilla(f, -w / 2 + .12, .2, 1.5, 200)
    if estilo == 3:   # toldillo de tela sobre la ventana
        for i in range(6):
            mm = mt(('#2f9e8f', '#fff4df')[i % 2], .85)
            x = .4 - .33 + i * .11 + .055
            caja(f, (x, -.17, 1.34), (.11, .36, .03), mm, r=.008, rot=(.5, 0, 0))
            cil(f, (x, -.33, 1.25), .055, .025, mm, n=14, rot=(pi / 2, 0, 0))
    # macetas en la puerta
    for s, esc in ((-1, 1.25), (1, .95)):
        maceta(g, (xp + s * .52, -d / 2 - .14, 0), esc, ('#e8283c', '#ff9f1c')[estilo % 2])
    return g

# ---------- iglesia ----------
def sillares(g, w, z0, z1, huecos=(), alto=.25, mat=None, tri=None):
    """Aparejo de piedra sobre una cara (ancho w, centrada). huecos: (x0,x1,z0,z1). tri: altura de hastial."""
    mat = mat or piedra()
    j = 0; z = z0
    while z < z1 - .06:
        a = min(alto, z1 - z); ww = w
        if tri:
            ww = w * max(0, 1 - (z + a - z0) / tri)
        x = -ww / 2
        prim = (.24 if j % 2 else .42)
        while x < ww / 2 - .03:
            l = prim if x == -ww / 2 else random.choice((.34, .44, .54))
            l = min(l, ww / 2 - x)
            cx, cz = x + l / 2, z + a / 2
            if not any(h0 - l / 2 < cx < h1 + l / 2 and k0 - a / 2 < cz < k1 + a / 2 for h0, h1, k0, k1 in huecos):
                caja(g, (cx, -.005 - random.random() * .012, cz), (l - .022, .075, a - .022), mat, r=.022)
            x += l
        z += a; j += 1

def reloj(g, x, z, r=.5):
    cil(g, (x, -.04, z), r, .1, mt('#fffdf0', .35, variacion=0), n=40, rot=(pi / 2, 0, 0))
    toro(g, (x, -.09, z), r + .03, .065, piedra('#c9a66b'), 40)
    toro(g, (x, -.11, z), r - .02, .02, laton(), 40)
    for i in range(12):
        a = i * pi / 6; l = .11 if i % 3 == 0 else .07
        caja(g, (x + (r - .1) * sin(a), -.095, z + (r - .1) * cos(a)), (.035 if i % 3 == 0 else .022, .012, l), hierro(), r=.004, rot=(0, a, 0))
    for a, l, an in ((-pi / 3, r * .5, .06), (pi / 3, r * .74, .04)):
        caja(g, (x + l / 2 * sin(a), -.115, z + l / 2 * cos(a)), (an, .015, l), hierro(), r=.006, rot=(0, a, 0))
    bola(g, (x, -.125, z), .05, laton())

def roseton(g, x, z, r=.52):
    cils = ('#e8384f', '#ffb000', '#2a9df4', '#33b56a', '#9b5de5', '#ff7a2f')
    cil(g, (x, -.02, z), r, .05, mt('#2a3a63', .2), n=40, rot=(pi / 2, 0, 0))
    def vid(c): return mt(c, .15, variacion=.05, brillo=.5, emision=c, fuerza=.3)
    pet = [(0, .06), (.075, .22), (.06, r - .14), (0, r - .08), (-.06, r - .14), (-.075, .22)]
    for i in range(10):
        a = i * pi / 5
        prisma(g, (x, -.055, z), pet, .025, vid(cils[i % 6]), .008, rot=(0, a, 0))
        aa = a + pi / 10
        barra(g, (x, -.07, z), (x + r * sin(aa), -.07, z + r * cos(aa)), .018, piedra(), 6)
        cil(g, (x + (r - .09) * sin(aa), -.06, z + (r - .09) * cos(aa)), .055, .02, vid(cils[(i + 3) % 6]), n=12, rot=(pi / 2, 0, 0))
    cil(g, (x, -.08, z), .095, .03, vid('#ffd23f'), n=20, rot=(pi / 2, 0, 0))
    toro(g, (x, -.08, z), .11, .022, piedra(), 24)
    toro(g, (x, -.06, z), r + .04, .085, piedra('#f0dfba'), 48)
    toro(g, (x, -.045, z), r + .17, .055, piedra('#c9a66b'), 48)

def contrafuerte(g, x, h=2.4, prof=.38, w=.36):
    m = piedra('#cbae80')
    for z0, z1, p in ((0, h * .55, prof), (h * .55, h, prof * .68)):
        n = int((z1 - z0) / .24 + .5)
        for i in range(n):
            caja(g, (x, -p / 2, z0 + (i + .5) * (z1 - z0) / n), (w, p, (z1 - z0) / n - .015), m, r=.028)
        prisma(g, (x, -p / 2, z1), [(-w / 2 - .03, 0), (w / 2 + .03, 0), (w / 2 + .03, .04), (-w / 2 - .03, .04)], p + .06, piedra('#f0dfba'))
    o = caja(g, (x, -prof * .3, h + .12), (w, prof * .72, .06), piedra('#f0dfba'), r=.02, rot=(.65, 0, 0))

def campana(g, loc):
    x, y, z = loc
    torno(g, loc, ((0, .02), (.34, -.02), (.36, .04), (.28, .12), (.22, .3), (.19, .46), (.14, .55), (0, .58)),
          mt('#d99a2b', .28, metalico=.9, variacion=0), 28)
    toro(g, (x, y, z + .03), .34, .018, laton(), 30, rot=(pi / 2, 0, 0))
    bola(g, (x, y, z - .04), .075, hierro())
    caja(g, (x, y, z + .66), (1.15, .16, .18), madera(), r=.04)
    for s in (-1, 1):
        caja(g, (x + s * .14, y, z + .62), (.05, .19, .26), hierro(), r=.01)

def iglesia():
    g = obj('iglesia', None)
    nucleo = mt('#f3e2bd', .95, relieve=.4)
    claro, cornisa = piedra('#f0dfba'), piedra('#c9a66b')
    W, D, H = 4.0, 5.0, 2.9; cy = .4
    nave = cara(g, (0, cy, 0))
    caja(nave, (0, 0, H / 2), (W - .06, D - .06, H), nucleo, r=.02)
    fr = cara(nave, (0, -D / 2 + .03, 0)); dr = cara(nave, (W / 2 - .03, 0, 0), pi / 2); iz = cara(nave, (-W / 2 + .03, 0, 0), -pi / 2)
    sillares(fr, W, .3, H - .05, huecos=((-.35, 1.15, 0, 2.35),))
    for lat in (dr, iz):
        sillares(lat, D, .3, H - .05, huecos=((-1.15, -.55, .9, 2.35), (.55, 1.15, .9, 2.35)))
        for x in (-.85, .85):   # ventanas altas de vidriera
            prisma(lat, (x, -.015, 1.1), pts_arco(.42, .8), .04, mt('#3fa0d8', .15, emision='#2f8fd0', fuerza=.25, brillo=.5), 0)
            caja(lat, (x, -.05, 1.6), (.035, .03, 1.0), claro, r=.006)
            for z in (1.4, 1.75):
                caja(lat, (x, -.05, z), (.42, .03, .03), claro, r=.006)
            dovelas(lat, x, 1.9, .21, claro, n=7, ancho=.12)
            for s in (-1, 1):
                caja(lat, (x + s * .27, -.04, 1.5), (.11, .11, .82), claro, r=.02)
            caja(lat, (x, -.07, 1.05), (.68, .17, .1), claro, r=.025)
        for x in (-2.2, 0, 2.2):
            contrafuerte(lat, x)
    for f, w in ((fr, W), (dr, D), (iz, D)):
        for i in range(int(w / .4)):   # zócalo y cornisa
            x = -w / 2 + (i + .5) * w / int(w / .4)
            if not (f is fr and -.45 < x < 1.3):
                caja(f, (x, -.06, .16), (w / int(w / .4) - .015, .18, .32), cornisa, r=.035)
            caja(f, (x, -.06, H - .04), (w / int(w / .4) - .008, .17, .13), claro, r=.03)
    contrafuerte(fr, 1.82, 2.5, .34, .38)
    tejado_dos_aguas(nave, W, D, H, 1.7, '#d2592c', nucleo, 'y', vuelo=.26, mat_viga=cornisa)
    sillares(cara(fr, (0, -.04, 0)), W, H + .06, H + 1.65, huecos=((-.35, 1.15, 2.7, 4.0),), alto=.23, tri=1.75)
    for s in (-1, 1):   # cornisa del hastial
        barra(fr, (s * 2.22, -.13, H - .06), (0, -.13, H + 1.66), .075, claro, 8)
    ap = (0, -D / 2 - .1, H + 1.82)
    caja(nave, (ap[0], ap[1], ap[2] + .08), (.22, .22, .16), claro)
    caja(nave, (ap[0], ap[1], ap[2] + .42), (.09, .09, .55), claro, r=.02)
    caja(nave, (ap[0], ap[1], ap[2] + .5), (.36, .09, .09), claro, r=.02)
    # portón
    portal = cara(fr, (0, -.04, 0))
    puerta(portal, .4, '#9a4f28', w=1.16, h=1.42, marco=claro, doble=True, z=.1)
    dovelas(portal, .4, 1.52, .74, cornisa, n=13, ancho=.13, prof=.16, y=-.04)
    for s in (-1, 1):
        x = .4 + s * .87
        cil(portal, (x, -.12, .86), .085, 1.4, claro, .072)
        caja(portal, (x, -.12, 1.6), (.24, .24, .12), claro); caja(portal, (x, -.12, .14), (.24, .24, .16), claro)
        for zz in (.35, .6, .85, 1.1, 1.35):
            for dx in (-.4, -.14):
                bola(portal, (.4 + s * -dx * 1.0 * (1 if abs(dx) < .3 else 1.05), -.075, zz), .022, hierro(), sub=1)
    for i, (w, y, z) in enumerate(((1.9, -.3, .07), (2.25, -.44, .03))):
        caja(fr, (.4, y, z), (w, .42, .12), piedra('#d8c6a0'), r=.035)
    roseton(cara(fr, (0, -.1, 0)), .4, 3.32, .46)
    # torre
    tx, ty = -2.52, -1.4
    t = cara(g, (tx, ty, 0))
    caja(t, (0, 0, 3.0), (1.94, 1.94, 6.0), nucleo, r=.02)
    for x, y, ang in ((0, -.97, 0), (.97, 0, pi / 2), (-.97, 0, -pi / 2), (0, .97, pi)):
        c = cara(t, (x, y, 0), ang)
        sillares(c, 2.0, .34, 6.0, huecos=((-.62, .62, 4.4, 5.75), (-.2, .2, 2.0, 3.0)))
        for i in range(4):
            caja(c, (-.75 + i * .5, -.07, .17), (.49, .2, .34), cornisa, r=.035)
        for z, s in ((4.15, 1), (6.05, 1.12)):
            caja(c, (0, -.08, z), (2.05 * s, .2, .16), claro, r=.035)
            caja(c, (0, -.05, z - .13), (1.98 * s, .13, .09), cornisa, r=.025)
        prisma(c, (0, -.015, 2.15), pts_arco(.24, .6), .05, mt('#43394a', .5), 0)
        dovelas(c, 0, 2.75, .12, claro, n=5, ancho=.09)
        caja(c, (0, -.07, 2.1), (.46, .16, .08), claro)
    reloj(cara(t, (0, -1.0, 0)), 0, 5.08)
    reloj(cara(t, (1.0, 0, 0), pi / 2), 0, 5.08)
    # campanario abierto
    zb = 6.18
    for sx in (-1, 1):
        for sy in (-1, 1):
            for i in range(5):
                caja(t, (sx * .68, sy * .68, zb + (i + .5) * .17), (.38, .38, .16), claro, r=.03)
            caja(t, (sx * .68, sy * .68, zb + .9), (.46, .46, .1), cornisa, r=.025)
    for x, y, ang in ((0, -.78, 0), (.78, 0, pi / 2), (-.78, 0, -pi / 2), (0, .78, pi)):
        c = cara(t, (x, y, 0), ang)
        r = .49; zi = zb + .95
        # enjutas sobre el arco
        prisma(c, (0, 0, zi), [(-.87, 0), (-r, 0)] + [(r * cos(pi - pi * i / 14), r * sin(pi * i / 14)) for i in range(15)] + [(r, 0), (.87, 0), (.87, .62), (-.87, .62)], .18, claro, .012)
        dovelas(c, 0, zi, r, cornisa, n=11, ancho=.13, prof=.08, y=-.1)
        barra(c, (-.5, -.02, zb + .3), (.5, -.02, zb + .3), .03, hierro())
        for i in range(7):
            barra(c, (-.42 + i * .14, -.02, zb), (-.42 + i * .14, -.02, zb + .3), .014, hierro(), 5)
        caja(c, (0, -.08, zi + .68), (1.95, .28, .14), claro, r=.035)
    campana(t, (0, 0, zb + .52))
    caja(t, (0, 0, zb - .02), (1.7, 1.7, .08), cornisa, r=.02)
    # chapitel de cerámica esmaltada
    z0 = zb + 1.72; a = 1.06; za = z0 + 1.55
    caja(t, (0, 0, z0 - .02), (2.05, 2.05, .1), claro, r=.03)
    esm = [mt(c, .18, variacion=.25, brillo=.6) for c in ('#1f9e9b', '#27b3a3')]
    tm = m_teja(.23, .083, .07, .022)
    q = [(-a, -a), (a, -a), (a, a), (-a, a)]
    for i in range(4):
        p0, p1 = q[i], q[(i + 1) % 4]
        faldon(t, [(*p0, z0 + .04), (*p1, z0 + .04), (0, 0, za), (0, 0, za)], esm[i % 2], paso=.175, fila=.17, malla=tm)
        caballete(t, (p0[0] * .98, p0[1] * .98, z0 + .1), (p0[0] * .06, p0[1] * .06, za - .04), mt('#f2b632', .2, brillo=.6, variacion=.15), r=.07, largo=.2)
        bola(t, (p0[0], p0[1], z0 + .14), .11, laton())
    bola(t, (0, 0, za + .08), .17, laton())
    barra(t, (0, 0, za), (0, 0, za + .85), .025, hierro())
    barra(t, (-.23, 0, za + .58), (.23, 0, za + .58), .022, hierro())
    bola(t, (0, 0, za + .42), .08, laton())
    prisma(t, (.02, 0, za + .88), [(-.22, .02), (-.1, -.03), (.08, -.04), (.14, .08), (.2, .09), (.15, .13), (.08, .11), (.02, .05), (-.08, .06), (-.2, .16)], .025, laton(), .006)
    return g

# ---------- molino ----------
def molino():
    g = obj('molino', None)
    blanco = mt('#fff8ea', .92, variacion=0, ruido=.06, escala=2, relieve=.6, escala_relieve=16)
    azul = pintura('#2b74b8', .5)
    torno(g, (0, 0, 0), ((1.34, 0), (1.3, .5), (1.18, 1.9), (1.06, 3.1), (1.02, 3.2), (0, 3.2)), blanco, 48)
    rz = lambda z: 1.33 - (1.33 - 1.05) * z / 3.15
    # zócalo de piedra
    for j in range(2):
        for i in range(30):
            a = (i + .5 * j) * 2 * pi / 30; r = rz(.1 + .16 * j) - .02
            caja(g, (r * cos(a), r * sin(a), .09 + .165 * j), (.14, .25, .155), piedra('#c7b08a'), r=.04, rot=(0, 0, a))
    for i in range(36):   # cenefa azul bajo el alero
        a = i * pi / 18
        caja(g, (1.05 * cos(a), 1.05 * sin(a), 3.08), (.06, .188, .13), azul, r=.015, rot=(0, 0, a))
    f = cara(g, (0, -1.29, 0))
    puerta(f, 0, '#2b74b8', w=.6, h=.78, marco=piedra('#e6d2a8'))
    farolillo(cara(g, (0, -rz(1.2) + .03, 0)), .56, 1.15)
    for ang, z in ((0.0, 2.05), (1.15, 1.5), (-1.15, 2.3), (pi, 1.9)):
        c = cara(g, (rz(z) * sin(ang), -rz(z) * cos(ang), 0), ang)
        ventana(c, 0, z, '#2b74b8', w=.3, h=.36, flores=(z < 2), abierta=True)
    # caperuza de pizarra de madera
    zb, za, R = 3.14, 4.55, 1.34
    torno(g, (0, 0, 0), ((1.0, zb), (R - .04, zb - .02), (.08, za - .05), (0, za)), mt('#4a2f24', .8), 40)
    tej = madera('#86503a')
    n = 8
    for j in range(n):
        t = j / n; r = R * (1 - t) + .08 * t; z = zb - .04 + (za - zb) * t
        m = max(8, int(2 * pi * r / .2)); inc = math.atan2(za - zb, R - .08)
        for i in range(m):
            a = (i + .5 * (j % 2)) * 2 * pi / m
            p = Vector((cos(a) * (r - .06), sin(a) * (r - .06), z + .11))
            rot = (Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(inc, 3, 'Y')).to_euler()
            caja(g, p, (.3, 2 * pi * r / m * .9, .035), tej, r=.012, rot=rot)
    toro(g, (0, 0, zb - .04), R - .04, .06, madera('#6b3f28'), 48, rot=(pi / 2, 0, 0))
    bola(g, (0, 0, za + .06), .13, laton()); barra(g, (0, 0, za), (0, 0, za + .5), .022, hierro())
    prisma(g, (.17, 0, za + .4), [(-.15, -.07), (.17, 0), (-.15, .08), (-.08, 0)], .02, pintura('#e8384f'))
    # eje y aspas: objeto aparte que gira sobre su Y local
    zh = 3.3
    barra(g, (0, -.7, zh), (0, -1.45, zh), .13, madera('#6b3f28'), 12)
    eje = obj('molino_aspas_eje', None, padre=g, loc=(0, -1.5, zh), rot=(0, -.4, 0))
    mad, lona = madera('#9a6238'), mt('#fff2cc', .95, variacion=.03, ruido=.07, escala=4, relieve=.5, escala_relieve=12, emision='#fff2cc', fuerza=.16)
    ribete = mt('#d9483b', .9)
    for i in range(4):
        a = cara(eje, (0, 0, 0), 0); a.rotation_euler = (0, i * pi / 2, 0)
        caja(a, (0, 0, 1.28), (.085, .08, 2.55), mad, r=.02)
        for k in range(8):
            caja(a, (.31, -.01, .62 + k * .27), (.62, .045, .04), mad, r=.01)
        for x in (.31, .6):
            caja(a, (x, -.01, 1.565), (.035, .045, 1.93), mad, r=.01)
        vs = []; fs = []; nx, nz = 5, 14
        for k in range(nz + 1):
            for j in range(nx + 1):
                u, v = j / nx, k / nz
                vs.append((.06 + .54 * u, .035 + .07 * sin(pi * u) * abs(sin(pi * v * 3.5)), .68 + 1.6 * v))
        fs = [(k * (nx + 1) + j, k * (nx + 1) + j + 1, (k + 1) * (nx + 1) + j + 1, (k + 1) * (nx + 1) + j) for k in range(nz) for j in range(nx)]
        obj('lona', de_datos('lona', vs, fs, lona), None, a)
        for z in (.7, 2.26):
            caja(a, (.33, .02, z), (.54, .03, .15), ribete, r=.01)
    cil(eje, (0, -.08, 0), .2, .22, mad, n=16, rot=(pi / 2, 0, 0), bisel=.03)
    bola(eje, (0, -.2, 0), .11, laton())
    for s, esc in ((-1, 1.5), (1, 1.2)):
        maceta(g, (s * .62, -1.38, 0), esc, '#e8283c')
    return g

# ---------- quiosco de música ----------
def quiosco():
    g = obj('quiosco', None)
    ang8 = lambda i: i * pi / 4 + pi / 8
    oct_ = lambda z, r, h, m, b=.03: cil(g, (0, 0, z), r, h, m, n=8, rot=(0, 0, pi / 8), bisel=b)
    oct_(.09, 2.14, .18, piedra('#d6bd92'), .05)
    oct_(.33, 1.95, .34, piedra('#f1ddb2'), .05)
    oct_(.52, 2.02, .09, piedra('#c9a66b'), .025)
    # suelo de tarima
    for i in range(-14, 15):
        x = i * .125; l = 2 * min(1.74, 2.44 - abs(x))
        if l > 0:
            caja(g, (x, 0, .575), (.117, l, .025), madera('#c4804a'), r=.006)
    for i in range(8):   # azulejos en el zócalo
        a = i * pi / 4
        c = cara(g, (1.8 * cos(a), 1.8 * sin(a), 0), a + pi / 2)
        for k in range(-3, 4):
            caja(c, (k * .19, -.002, .33), (.16, .03, .16), mt(('#2b74b8', '#ffd23f')[k % 2], .15, brillo=.6, variacion=.15), r=.015)
            caja(c, (k * .19, -.018, .33), (.07, .012, .07), mt('#fff8ea', .15, brillo=.6), r=.006, rot=(0, pi / 4, 0))
    # peldaños al frente
    for k, (z, y) in enumerate(((.07, -2.22), (.2, -2.06), (.33, -1.9))):
        caja(g, (0, y, z), (1.1, .34, .14), piedra('#e6d2a8'), r=.035)
    verde = pintura('#1f6f6a', .35); crema = pintura('#fff4df', .4)
    for i in range(8):
        a = ang8(i); p = (1.72 * cos(a), 1.72 * sin(a))
        torno(g, (*p, .55), ((.14, 0), (.14, .1), (.08, .16), (.062, .3), (.05, 1.7), (.065, 1.75), (.055, 1.8), (.12, 1.92), (.12, 1.98), (0, 1.98)), crema, 14)
        for zz in (.86, 2.22):
            toro(g, (*p, zz), .07, .022, laton(), 16, rot=(pi / 2, 0, 0))
        a2 = ang8(i + 1); q = (1.72 * cos(a2), 1.72 * sin(a2))
        P0, P1 = Vector((*p, 0)), Vector((*q, 0))
        d = P1 - P0; dn = d.normalized()
        # ménsulas curvas del arco
        for ini, s in ((P0, 1), (P1, -1)):
            tubo(g, [ini + dn * s * t + Vector((0, 0, z)) for t, z in ((.03, 2.0), (.08, 2.2), (.22, 2.36), (.45, 2.46), (.66, 2.5))], .022, verde)
            toro(g, ini + dn * s * .2 + Vector((0, 0, 2.43)), .07, .014, verde, 16, rot=(0, 0, math.atan2(d.y, d.x)))
        if i != 5:   # barandilla (hueco al frente)
            barra(g, P0 + Vector((0, 0, 1.06)), P1 + Vector((0, 0, 1.06)), .04, laton())
            barra(g, P0 + Vector((0, 0, .68)), P1 + Vector((0, 0, .68)), .022, verde)
            for k in range(1, 8):
                pt = P0.lerp(P1, k / 8)
                barra(g, pt + Vector((0, 0, .58)), pt + Vector((0, 0, 1.06)), .017, verde, 6)
                if k % 2 == 0:
                    toro(g, pt + Vector((0, 0, .87)), .075, .013, verde, 16, rot=(0, 0, math.atan2(d.y, d.x)))
    oct_(2.57, 1.96, .17, crema, .035)
    oct_(2.69, 2.06, .08, laton(), .02)
    # cubierta acampanada de escamas esmaltadas
    perfil = ((2.2, 2.72), (1.72, 2.89), (1.2, 3.07), (.72, 3.29), (.36, 3.52), (.14, 3.64))
    rojo = mt('#e8384f', .22, brillo=.5, variacion=.1); bl = mt('#fff1da', .25, brillo=.5, variacion=.06)
    for i in range(8):
        a0, a1 = ang8(i), ang8(i + 1); m = rojo if i % 2 else bl
        vs = []
        for r, z in perfil:
            vs += [(r * cos(a0), r * sin(a0), z), (r * cos(a1), r * sin(a1), z)]
        fs = [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(len(perfil) - 1)]
        obj('gajo', de_datos('gajo', vs, fs, m, False), None, g)
        tubo(g, [(r * cos(a0), r * sin(a0), z + .015) for r, z in perfil], .045, laton())
        # faldón de lambrequín festoneado
        A, B = Vector((2.2 * cos(a0), 2.2 * sin(a0), 2.72)), Vector((2.2 * cos(a1), 2.2 * sin(a1), 2.72))
        d = B - A; an = math.atan2(d.y, d.x)
        for k in range(8):
            pt = A.lerp(B, (k + .5) / 8); w = d.length / 8
            mm = rojo if k % 2 == 0 else bl
            prisma(g, pt, [(-w / 2, .02), (-w / 2, -.08)] + [(-w / 2 * cos(pi * t / 6), -.08 - w / 2 * sin(pi * t / 6)) for t in range(1, 6)] + [(w / 2, -.08), (w / 2, .02)], .035, mm, .006, rot=(0, 0, an))
        for k in range(6):   # bombillas en el alero
            pt = A.lerp(B, k / 6) * 1.012; pt.z = 2.75
            bola(g, pt, .048, luz('#ffd480', 2.6), sub=1)
    torno(g, (0, 0, 3.6), ((.2, 0), (.24, .05), (.1, .11), (.08, .16), (.18, .27), (.08, .37), (.03, .41), (.02, .58), (0, .58)), laton(), 20)
    prisma(g, (.15, 0, 4.12), [(-.14, -.08), (.2, -.02), (-.14, .06)], .02, pintura('#ffd23f'))
    # instrumentos: bombo y atriles
    cil(g, (.55, .35, .92), .32, .24, pintura('#e8384f'), n=28, rot=(pi / 2, 0, 0))
    for y in (.22, .48):
        cil(g, (.55, y, .92), .29, .02, mt('#fff8ea', .6), n=28, rot=(pi / 2, 0, 0))
        toro(g, (.55, y, .92), .31, .025, laton(), 30)
    for x, y in ((-.65, -.3), (0, .75), (-.7, .6)):
        barra(g, (x, y, .58), (x, y, 1.25), .018, hierro())
        caja(g, (x, y, 1.3), (.34, .03, .24), hierro(), r=.008, rot=(-.4, 0, 0))
        caja(g, (x, y - .02, 1.3), (.28, .012, .18), mt('#fffdf4', .8), r=.002, rot=(-.4, 0, 0))
    torno(g, (-.2, -.15, .6), ((0, .3), (.05, .32), (.09, .55), (.24, .72), (.25, .74), (0, .6)), laton(), 20, rot=(.5, .3, 0))
    return g

# ---------- fuente ----------
def fuente():
    g = obj('fuente', None)
    marmol = mt('#eadfca', .45, variacion=.06, ruido=.1, escala=3, brillo=.2)
    borde = piedra('#d9c6a2')
    agua = mt('#2fbfe0', .04, variacion=0, ruido=.18, escala=3, brillo=.5, relieve=.9, escala_relieve=6, color2='#6fe0ee')
    chorro = translucido('#d4f6ff', .6, .3)
    cortina = translucido('#a8ecff', .3, .22)
    espuma = mt('#f4fdff', .5, variacion=0, emision='#e8fbff', fuerza=.15)
    cil(g, (0, 0, .05), 1.86, .1, piedra('#c9b18a'), n=16, bisel=.03)
    cil(g, (0, 0, .24), 1.62, .34, mt('#2a8fb5', .7), n=48)
    n = 20
    for i in range(n):   # brocal y azulejos
        a = i * 2 * pi / n
        caja(g, (1.66 * cos(a), 1.66 * sin(a), .25), (.17, 2 * pi * 1.66 / n * .98, .34), marmol, r=.03, rot=(0, 0, a))
        caja(g, (1.66 * cos(a), 1.66 * sin(a), .47), (.31, 2 * pi * 1.72 / n * .97, .12), borde, r=.045, rot=(0, 0, a))
        for k in (-1, 0, 1):
            aa = a + k * .09
            m = mt(('#1d63b0', '#fff4df', '#ffc928')[(i + k) % 3], .12, brillo=.7, variacion=.12)
            caja(g, (1.755 * cos(aa), 1.755 * sin(aa), .25), (.03, .135, .135), m, r=.012, rot=(0, 0, aa))
    cil(g, (0, 0, .44), 1.52, .03, agua, n=64)
    torno(g, (0, 0, .4), ((.42, 0), (.44, .1), (.24, .18), (.17, .45), (.26, .62), (.2, .75), (.3, .9), (0, .9)), marmol, 24)
    def taza(z, R):
        torno(g, (0, 0, z), ((0, 0), (R * .35, .02), (R * .8, .14), (R, .26), (R + .05, .29), (R + .04, .34), (R - .04, .33), (R - .1, .27), (0, .22)), marmol, 40)
        cil(g, (0, 0, z + .295), R - .065, .02, agua, n=40)
        for i in range(12):
            a = i * pi / 6
            bola(g, (R * .82 * cos(a), R * .82 * sin(a), z + .15), .055, borde, (1, 1, 1.5), 1)
    taza(1.25, .82)
    torno(g, (0, 0, 1.5), ((.2, 0), (.11, .18), (.09, .4), (.16, .52), (0, .52)), marmol, 20)
    taza(1.95, .45)
    torno(g, (0, 0, 2.2), ((.1, 0), (.05, .14), (.1, .24), (.13, .34), (.06, .46), (0, .48)), laton(), 16)
    def caida(a, r0, z0, r1, z1, sube, grueso):
        pts = []
        for k in range(13):
            t = k / 12; r = r0 + (r1 - r0) * t
            pts.append((r * cos(a), r * sin(a), z0 + (z1 - z0) * t * t + sube * 4 * t * (1 - t)))
        tubo(g, pts, grueso * .8, chorro)
        for k in range(9):
            i = random.randrange(5, 13); p = pts[i]
            bola(g, (p[0] + random.uniform(-.05, .05), p[1] + random.uniform(-.05, .05), p[2] + random.uniform(-.06, .06)), random.uniform(.016, .032), chorro, sub=1)
        e = pts[-1]
        toro(g, (e[0], e[1], z1 + .012), .075, .012, espuma, 16, rot=(pi / 2, 0, 0))
        for k in range(4):
            bola(g, (e[0] + random.uniform(-.1, .1), e[1] + random.uniform(-.1, .1), z1 + random.uniform(0, .08)), random.uniform(.015, .032), espuma, sub=1)
    for r0, z0, r1, z1 in ((.5, 2.27, .58, 1.55), (.87, 1.57, .99, .46)):   # cortinas de agua
        n, m = 96, 8; vs = []
        for i in range(n):
            a = i * 2 * pi / n; onda = .5 + .5 * sin(a * 23) * sin(a * 7 + 1)
            for k in range(m + 1):
                t = k / m; rr = r0 + (r1 - r0) * math.sqrt(t) + .025 * onda * t
                vs.append((rr * cos(a), rr * sin(a), z0 + (z1 - z0) * t))
        fs = [(i * (m + 1) + k, ((i + 1) % n) * (m + 1) + k, ((i + 1) % n) * (m + 1) + k + 1, i * (m + 1) + k + 1) for i in range(n) for k in range(m)]
        obj('cortina', de_datos('cortina', vs, fs, cortina), None, g)
        toro(g, (0, 0, z1 + .01), r1 + .015, .03, espuma, 64, rot=(pi / 2, 0, 0))
    for i in range(6):   # taza alta -> media
        caida(i * pi / 3 + .3, .46, 2.28, .68, 1.56, .18, .022)
    for i in range(10):  # taza media -> pilón
        caida(i * pi / 5, .85, 1.57, 1.18, .46, .16, .028)
    for i in range(8):   # surtidores del brocal hacia dentro
        caida(i * pi / 4 + pi / 8, 1.5, .52, 1.18, .46, .5, .016)
        bola(g, (1.5 * cos(i * pi / 4 + pi / 8), 1.5 * sin(i * pi / 4 + pi / 8), .53), .07, laton())
    for i in range(7):   # surtidor central
        a = i * 2 * pi / 7
        tubo(g, [(r * cos(a), r * sin(a), z) for r, z in ((0, 2.66), (.06, 2.92), (.15, 2.98), (.24, 2.86), (.3, 2.6), (.33, 2.3))], .016, chorro)
    return g

# ---------- colocación ----------
def poner(o, x, z, ry=0.0, s=1.0, padre=None, y=SUELO):
    o.location = C.P(x, y, z); o.rotation_euler = (0, 0, ry); o.scale = (s, s, s)
    if padre: o.parent = padre
    return o

def colocar_edificios():
    """Todos los edificios con las posiciones, giros y escalas de mundo.js. Devuelve el vacío padre."""
    _cache.clear()
    random.seed(11)
    g = obj('edificios', None)
    poner(iglesia(), -8.6, -8.9, .12, 1, g)
    poner(casa(2.3, 3.1, 2, '#ffb54d', '#cf5326', '#2f7fb8', estilo=0, eje='y', nombre='casa_balcon'), -14.7, -8, .45, 1, g)
    poner(casa(2.2, 2.2, 2, '#ffc2a8', '#e06a34', '#2f8a52', estilo=1, eje='x', nombre='casa_buganvilla'), -16, -3.9, 1, 1, g)
    poner(casa(2.2, 3.0, 2, '#fff6e3', '#d85a32', '#c93a62', estilo=2, eje='x', nombre='casa_blanca'), -2.9, -9.4, -.05, 1, g)
    poner(casa(2.0, 1.9, 1.8, '#ffdc7a', '#cf4f2a', '#e8425f', contra='#2f9e8f', estilo=3, eje='y', nombre='casa_plaza'), -7.9, -.2, .35, .86, g)
    poner(casa(2.0, 2.0, 2, '#9fd3e6', '#d9652f', '#7b45bd', estilo=4, eje='x', nombre='casa_azul'), 16.2, -4.6, -.8, .9, g)
    poner(molino(), -16.6, 1, .75, .9, g)
    poner(quiosco(), .2, .5, 0, .9, g)
    poner(fuente(), -4.6, .3, 0, 1, g)
    return g
