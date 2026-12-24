"""Builds public/tenkaichi/fighters/*.glb and public/tenkaichi/anims.glb. Run it in Blender, see README.md."""

import json
import os
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))

from float_clips import author_floats  # noqa: E402
from glb import strip_tracks  # noqa: E402
from retarget import retarget  # noqa: E402
from rocketbox import delete_body, import_model, shade_materials  # noqa: E402

SOURCES = Path(os.environ.get('NTP_3D_TOOLS', 'E:/ntp-3d-tools'))
OUTPUT = HERE.parents[1] / 'public' / 'tenkaichi'

# one armature serves every clip: the models share bone names and rest pose
RIG_MODEL = 'Sports_Male_04'
PELVIS = 'Bip01 Pelvis'
FRAMES_PER_SECOND = 30
LIBRARY_FILE = 'AnimationLibrary_Godot_Standard.glb'
# the library has no floating, so `hover` and `fly` are posed by float_clips.py
CLIPS = {
    'idle': 'Idle_Loop',
    'run': 'Jog_Fwd_Loop',
    'punch': 'Punch_Cross',
}


def list_models():
    roster = json.loads((HERE / 'roster.json').read_text(encoding='utf-8'))
    return sorted(set(roster.values()))


def find_library():
    return next((SOURCES / 'anims' / 'ual1').rglob(LIBRARY_FILE))


def export_glb(path, **options):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_yup=True, **options)


def report(path):
    print('BUILT', path.relative_to(OUTPUT).as_posix(), path.stat().st_size)


def build_fighter(name):
    path = OUTPUT / 'fighters' / f'{name}.glb'
    folder = SOURCES / 'rocketbox' / name
    import_model(folder, name)
    shade_materials(folder / 'Textures')
    export_glb(path, export_animations=False, export_image_format='WEBP')
    report(path)


def build_animations():
    path = OUTPUT / 'anims.glb'
    library = find_library()
    rig = import_model(SOURCES / 'rocketbox' / RIG_MODEL, RIG_MODEL)
    delete_body()
    bpy.context.scene.render.fps = FRAMES_PER_SECOND
    animated = retarget(rig, library, CLIPS)
    author_floats(rig, animated)
    export_glb(path, export_animation_mode='NLA_TRACKS')
    strip_tracks(path, rotated=set(animated), translated={PELVIS})
    report(path)


def main():
    for name in list_models():
        build_fighter(name)
    build_animations()


main()
