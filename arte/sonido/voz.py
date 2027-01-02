"""
`npm run voz`: graba public/son/voz/<clave>.mp3 con los textos de voz.json (docs/voz.md).

Necesita ffmpeg, Piper (`pip install piper-tts`) y la voz es_ES-sharvard-medium:
  https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-es_ES-sharvard-medium.tar.bz2
Se descomprime donde sea y se dice dónde está (la carpeta o el .onnx), por argumento o variable:
  PIPER_VOZ=/ruta/vits-piper-es_ES-sharvard-medium npm run voz
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
from piper import PiperVoice, SynthesisConfig

RAIZ = Path(__file__).resolve().parents[2]
SALIDA = RAIZ / 'public/son/voz'
# Los retos de «En punto» (en-punto-reglas.ts).
NUMEROS = dict(zip(range(5, 16), 'cinco seis siete ocho nueve diez once doce trece catorce quince'.split()))
# Silencios, en segundos: tras el nombre del juego y entre las demás frases.
TRAS_NOMBRE, ENTRE = 0.4, 0.22
NIVEL = 'loudnorm=I=-16:TP=-2:LRA=11'


def textos():
    salida = json.loads((RAIZ / 'arte/sonido/voz.json').read_text(encoding='utf-8'))
    plantilla = salida.pop('en-punto')
    for n, letras in NUMEROS.items():
        salida[f'en-punto-{n}'] = plantilla.replace('{n}', letras)
    return salida


def recortar(x, hz):
    """Quita el silencio de los extremos, dejando un margen para no comerse las letras."""
    suena = np.flatnonzero(np.abs(x) > 300)
    margen = int(0.04 * hz)
    return x[max(0, suena[0] - margen):suena[-1] + margen]


def grabar(voz, texto, wav):
    hz = voz.config.sample_rate
    trozos = []
    # Piper devuelve un trozo por frase: el primero es el nombre del juego.
    for i, c in enumerate(voz.synthesize(texto, SynthesisConfig(speaker_id=1, length_scale=1.05))):
        if i:
            trozos.append(np.zeros(int((TRAS_NOMBRE if i == 1 else ENTRE) * hz), np.int16))
        trozos.append(recortar(c.audio_int16_array, hz))
    with wave.open(str(wav), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(hz)
        w.writeframes(np.concatenate(trozos).tobytes())


def ffmpeg(*args):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-y', *map(str, args)],
                          check=True, capture_output=True, text=True).stderr


def mp3(wav, destino):
    """Dos pasadas: se mide y luego se iguala el volumen."""
    medida = ffmpeg('-i', wav, '-af', f'{NIVEL}:print_format=json', '-f', 'null', '-')
    m = json.loads(medida[medida.rindex('{'):medida.rindex('}') + 1])
    filtro = (f"{NIVEL}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
              f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}")
    ffmpeg('-i', wav, '-af', filtro, '-ar', '22050', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '32k',
           '-map_metadata', '-1', destino)
    pico = float(re.search(r'max_volume: (\S+) dB', ffmpeg('-i', destino, '-af', 'volumedetect', '-f', 'null', '-'))[1])
    kb = destino.stat().st_size / 1024
    print(f'{destino.stem:16} {kb:5.1f} KB  pico {pico} dB')
    assert pico <= -1 and kb < 45, destino.stem


def main():
    ruta = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('PIPER_VOZ')
    if not ruta:
        sys.exit(__doc__)
    ruta = Path(ruta)
    voz = PiperVoice.load(ruta if ruta.is_file() else next(ruta.glob('*.onnx')))
    SALIDA.mkdir(parents=True, exist_ok=True)
    todos = textos()
    for viejo in SALIDA.glob('*.mp3'):
        if viejo.stem not in todos:
            viejo.unlink()
    with tempfile.TemporaryDirectory() as tmp:
        for clave, texto in todos.items():
            wav = Path(tmp) / f'{clave}.wav'
            grabar(voz, texto, wav)
            mp3(wav, SALIDA / f'{clave}.mp3')


if __name__ == '__main__':
    main()
