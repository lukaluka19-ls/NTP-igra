"""Poses the floating clips on a Biped armature: the idle stance held upright in the air, knees
bent, toes pointed and arms a little off the body, breathing in a seamless loop.
"""

import math
from dataclasses import dataclass

import bpy
from mathutils import Quaternion, Vector

from retarget import (TARGET_PELVIS, add_tracks, find_aim_child, key_rotation, measure_local_rest,
                      measure_pelvis_location, order_bones, split_side)

STANCE_CLIP = 'idle'
# in Blender the models face -y, with their left towards +x
SIDEWAYS = Vector((1, 0, 0))
SIDES = {'.L': 1, '.R': -1}
CHEST, NECK = 'Spine1', 'Neck'
CHEST_BREATH = 1.5     # degrees


@dataclass(frozen=True)
class Aim:
    """Where a limb points, in degrees from straight down."""
    out: float          # away from the other side of the body
    forward: float      # to where the face looks; negative trails behind


@dataclass(frozen=True)
class Float:
    seconds: float      # one loop
    bob: float          # metres up and down
    lift: float         # metres the hips are raised, so hanging toes stay off the ground
    chin: float         # degrees the neck tips back, to look ahead while leaning
    left: dict
    right: dict


@dataclass(frozen=True)
class Sway:
    """How far a limb gives way to the bob, and how late in radians."""
    out: float
    forward: float
    lag: float


@dataclass
class Stance:
    rotations: dict     # of every bone, against its parent
    pelvis: Vector


SWAYS = {
    'UpperArm': Sway(2.5, 1, 0.5),
    'Forearm': Sway(2, 3, 0.9),
    'Thigh': Sway(0, 1.5, 0.6),
    'Calf': Sway(0, 4, 1.1),
    'Foot': Sway(0, 5, 1.5),
}

FLOATS = {
    'hover': Float(
        seconds=2.6, bob=0.035, lift=0.14, chin=0,
        left={'UpperArm': Aim(17, -6), 'Forearm': Aim(9, 18),
              'Thigh': Aim(6, 22), 'Calf': Aim(4, -30), 'Foot': Aim(4, 2)},
        right={'UpperArm': Aim(17, -6), 'Forearm': Aim(9, 18),
               'Thigh': Aim(5, 2), 'Calf': Aim(4, -14), 'Foot': Aim(4, 18)},
    ),
    'fly': Float(
        seconds=2.0, bob=0.02, lift=0.14, chin=18,
        left={'UpperArm': Aim(19, -30), 'Forearm': Aim(13, -10),
              'Thigh': Aim(5, 4), 'Calf': Aim(3, -40), 'Foot': Aim(3, -18)},
        right={'UpperArm': Aim(19, -30), 'Forearm': Aim(13, -10),
               'Thigh': Aim(4, -16), 'Calf': Aim(3, -28), 'Foot': Aim(3, -4)},
    ),
}


def author_floats(rig, bones):
    """Gives the rig one NLA track per floating clip, keying the same bones as the stance clip."""
    stance = read_stance(rig)
    add_tracks(rig, {name: bake_float(rig, stance, set(bones), name, shape) for name, shape in FLOATS.items()})


def read_stance(rig):
    action = rig.animation_data.nla_tracks[STANCE_CLIP].strips[0].action
    rig.animation_data.action = action
    rig.animation_data.action_slot = action.slots[0]
    bpy.context.scene.frame_set(0)
    world = {bone.name: (rig.matrix_world @ rig.pose.bones[bone.name].matrix).to_quaternion()
             for bone in rig.data.bones}
    rotations = {bone.name: find_parent_world(rig, world, bone).inverted() @ world[bone.name]
                 for bone in rig.data.bones}
    return Stance(rotations, rig.pose.bones[TARGET_PELVIS].location.copy())


def find_parent_world(rig, world, bone):
    return world[bone.parent.name] if bone.parent else rig.matrix_world.to_quaternion()


def bake_float(rig, stance, bones, name, shape):
    action = bpy.data.actions.new(name)
    rig.animation_data.action = action
    frames = round(shape.seconds * bpy.context.scene.render.fps)
    previous = {}
    # the last frame repeats the first, which closes the loop
    for frame in range(frames + 1):
        phase = 2 * math.pi * frame / frames
        key_float_rotations(rig, stance, bones, shape, phase, previous, frame)
        key_bob(rig, stance, shape, phase, frame)
    return action


def key_float_rotations(rig, stance, bones, shape, phase, previous, frame):
    world = {}
    for bone in order_bones(rig):
        parent_world = find_parent_world(rig, world, bone)
        carried = parent_world @ stance.rotations[bone.name]
        world[bone.name] = pose_in_world(rig, bones, bone, carried, shape, phase)
        if bone.name in bones:
            rotation = measure_local_rest(bone).inverted() @ parent_world.inverted() @ world[bone.name]
            key_rotation(rig.pose.bones[bone.name], rotation, previous, frame)


def pose_in_world(rig, bones, bone, carried, shape, phase):
    """Turns a bone, as its parent carries it, to what the float asks of it."""
    part, side = split_side(bone.name)
    if part == CHEST:
        return tip_back(carried, CHEST_BREATH * math.sin(phase))
    if part == NECK:
        return tip_back(carried, shape.chin)
    limb = shape.left if side == '.L' else shape.right
    if side and part in limb:
        wanted = direct(sway_aim(limb[part], SWAYS[part], phase), SIDES[side])
        return aim_bone(rig, bones, bone, carried, wanted)
    return carried


def tip_back(rotation, degrees):
    return Quaternion(SIDEWAYS, math.radians(-degrees)) @ rotation


def sway_aim(aim, sway, phase):
    wave = math.sin(phase - sway.lag)
    return Aim(aim.out + sway.out * wave, aim.forward + sway.forward * wave)


def direct(aim, side):
    return Vector((side * math.tan(math.radians(aim.out)), -math.tan(math.radians(aim.forward)), -1)).normalized()


def aim_bone(rig, bones, bone, rotation, wanted):
    """Swings the bone so that it points the wanted way, without twisting it."""
    child = rig.data.bones[find_aim_child(rig, bones, bone.name)]
    along = bone.matrix_local.inverted() @ child.head_local
    return (rotation @ along).rotation_difference(wanted) @ rotation


def key_bob(rig, stance, shape, phase, frame):
    pose_bone = rig.pose.bones[TARGET_PELVIS]
    rise = Vector((0, 0, shape.lift + shape.bob * math.sin(phase)))
    pose_bone.location = stance.pelvis + measure_pelvis_location(rig, rise)
    pose_bone.keyframe_insert('location', frame=frame)
