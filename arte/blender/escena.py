"""Monta la escena entera y renderiza.
python escena.py [ancho] [muestras] [salida] [x0 y0 x1 y1]"""
import sys, os, time, traceback, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *

def montar(partes=None):
    limpiar()
    todas = [('terreno', 'colocar_terreno'), ('casillas', 'colocar_casillas'), ('vegetacion', 'colocar_vegetacion'),
             ('decorado', 'colocar_decorado'), ('edificios', 'colocar_edificios'), ('feria', 'colocar_feria')]
    for mod, fn in todas:
        if partes and mod not in partes: continue
        t = time.time()
        try:
            getattr(importlib.import_module(mod), fn)()
            print(f'[escena] {mod}: {time.time() - t:.1f}s', flush=True)
        except Exception:
            print(f'[escena] {mod} FALLA'); traceback.print_exc()
    luces(); camara()

def revisar():
    """Lanza rayos de la cámara a la cara de cada casilla y dice qué la tapa."""
    import math
    from casillas import ORDEN
    from terreno import sitio
    sc = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    ojo = sc.camera.location.copy()
    for i in range(len(ORDEN)):
        (x, z), a = sitio(i)
        tapan = {}
        for dx in (-.55, -.28, 0, .28, .55):
            for dz in (-.55, -.28, 0, .28, .55):
                p = P(x + dx * math.cos(a) + dz * math.sin(a), .9, z - dx * math.sin(a) + dz * math.cos(a))
                d = (p - ojo).normalized()
                hay, loc, _, _, o, _ = sc.ray_cast(dg, ojo, d)
                if hay and (loc - ojo).length < (p - ojo).length - .25:
                    r, cadena = o, []
                    while r: cadena.append(r.name.split('.')[0]); r = r.parent
                    if not any(n.startswith('casilla_') for n in cadena):
                        k = '/'.join(cadena[::-1][:3]); tapan[k] = tapan.get(k, 0) + 1
        if tapan: print(f'[tapa] casilla {i} ({ORDEN[i]}) en ({x:.1f},{z:.1f}):', tapan)
    print('[tapa] revisado')

if __name__ == '__main__':
    a = sys.argv[1:]
    ancho = int(a[0]) if a else 1920
    muestras = int(a[1]) if len(a) > 1 else 48
    salida = a[2] if len(a) > 2 else '/tmp/arte/terreno-entero.png'
    borde = tuple(map(float, a[3:7])) if len(a) > 6 else None
    montar(os.environ.get('PARTES', '').split(',') if os.environ.get('PARTES') else None)
    if os.environ.get('REVISAR'): revisar()
    t = time.time()
    render(salida, ancho, muestras, borde)
    print(f'[escena] render {time.time() - t:.1f}s')
