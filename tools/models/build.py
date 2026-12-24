"""Builds public/tenkaichi/fighters/*.glb and public/tenkaichi/anims.glb, or with --anims-only just
the latter. Run it in Blender, see README.md."""

import json
import os
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))

from fight_clips import author_fights  # noqa: E402
from float_clips import author_floats  # noqa: E402
from glb import strip_tracks  # noqa: E402
from retarget import MANNEQUIN, RIGIFY, Cut, retarget  # noqa: E402
from rocketbox import delete_body, import_model, shade_materials  # noqa: E402
from step_clips import author_steps  # noqa: E402

SOURCES = Path(os.environ.get('NTP_3D_TOOLS', 'E:/ntp-3d-tools'))
OUTPUT = HERE.parents[1] / 'public' / 'tenkaichi'

# one armature serves every clip: the models share bone names and rest pose
RIG_MODEL = 'Sports_Male_04'
PELVIS = 'Bip01 Pelvis'
ANIMATIONS_ONLY = '--anims-only'
FRAMES_PER_SECOND = 30
# What the libraries have. They have no floating, kick or fitting reactions, so float_clips.py,
# fight_clips.py and step_clips.py pose those.
LIBRARIES = [
    ('ual1', 'AnimationLibrary_Godot_Standard.glb', RIGIFY, {
        'idle': [Cut('Idle_Loop')],
        'run': [Cut('Sprint_Loop')],
        'jab': [Cut('Punch_Jab')],
        'cross': [Cut('Punch_Cross')],
    }),
    ('ual2', 'UAL2_Standard.glb', MANNEQUIN, {
        'ko': [Cut('Hit_Knockback')],
        'down': [Cut('Hit_Knockback', first=10)],
        'getUp': [Cut('LayToIdle')],
    }),
]


def list_models():
    roster = json.loads((HERE / 'roster.json').read_text(encoding='utf-8'))
    return sorted(set(roster.values()))


def find_library(folder, file):
    return next((SOURCES / 'anims' / folder).rglob(file))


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


def copy_clips(rig):
    """Returns the names of the bones the clips animate, the same for every library."""
    animated = set()
    for folder, file, naming, clips in LIBRARIES:
        animated.update(retarget(rig, find_library(folder, file), naming, clips))
    return sorted(animated)


def build_animations():
    path = OUTPUT / 'anims.glb'
    rig = import_model(SOURCES / 'rocketbox' / RIG_MODEL, RIG_MODEL)
    delete_body()
    bpy.context.scene.render.fps = FRAMES_PER_SECOND
    animated = copy_clips(rig)
    author_floats(rig, animated)
    author_fights(rig, animated)
    author_steps(rig, animated)
    export_glb(path, export_animation_mode='NLA_TRACKS')
    strip_tracks(path, rotated=set(animated), translated={PELVIS})
    report(path)


def read_options():
    """Blender ignores what follows a lone --, which leaves it to the script."""
    options = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    unknown = set(options) - {ANIMATIONS_ONLY}
    if unknown:
        raise SystemExit(f'unknown options: {" ".join(sorted(unknown))}')
    return options


def build_fighters():
    for name in list_models():
        build_fighter(name)


def main():
    if ANIMATIONS_ONLY not in read_options():
        build_fighters()
    build_animations()


main()
