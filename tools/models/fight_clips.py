"""Turns the key poses of fight_poses.py into clips on a Biped armature. Standing feet are kept on
their spot by bending the knees to reach it, so they do not slide while the hips move.
"""

import math
from dataclasses import dataclass

import bpy
from mathutils import Quaternion, Vector

from fight_poses import CLIPS
from float_clips import SIDES, aim_bone
from retarget import TARGET_PELVIS, add_tracks, key_rotation, measure_local_rest, measure_pelvis_location, order_bones, split_side

GUARD_CLIP = 'jab'      # its first frame is the stance every pose starts from
OPEN_CLIP = 'idle'      # its first frame has the hands open
FORWARD_AXIS, UP_AXIS, SIDEWAYS_AXIS = Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0))
SPINE = ('Spine', 'Spine1', 'Spine2')
NECK = ('Neck', 'Head')
ARM_PARTS = ('UpperArm', 'Forearm', 'Hand')
LEG_PARTS = ('Thigh', 'Calf', 'Foot')
# the next bone along a limb, which tells where it points
TIPS = {'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Hand': 'Finger2', 'Thigh': 'Calf', 'Calf': 'Foot', 'Foot': 'Toe0'}


@dataclass
class Guard:
    rotations: dict     # of every bone, against its parent
    open_rotations: dict
    world: dict         # of every bone, in the world
    heads: dict         # where every bone starts
    pelvis: Vector      # where the hips are
    aims: dict          # where every limb points


def author_fights(rig, bones):
    """Gives the rig one NLA track per fighting clip, keying the same bones as the other clips."""
    guard = read_guard(rig)
    bones = set(bones)
    add_tracks(rig, {name: bake_fight(rig, guard, bones, name, keys) for name, keys in CLIPS.items()})


def name_bone(limb):
    """'L Thigh' to 'Bip01 L Thigh'."""
    return f'Bip01 {limb}'


def read_stance_of(rig, clip):
    track = rig.animation_data.nla_tracks[clip]
    action = track.strips[0].action
    rig.animation_data.action = action
    rig.animation_data.action_slot = action.slots[0]
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()
    world = {bone.name: (rig.matrix_world @ rig.pose.bones[bone.name].matrix).to_quaternion() for bone in rig.data.bones}
    heads = {bone.name: rig.matrix_world @ rig.pose.bones[bone.name].head for bone in rig.data.bones}
    rotations = {bone.name: find_parent_world(rig, world, bone).inverted() @ world[bone.name] for bone in rig.data.bones}
    return rotations, world, heads


def read_guard(rig):
    tracks = list(rig.animation_data.nla_tracks)
    for track in tracks:
        track.mute = True
    open_rotations = read_stance_of(rig, OPEN_CLIP)[0]
    rotations, world, heads = read_stance_of(rig, GUARD_CLIP)
    rig.animation_data.action = None
    for track in tracks:
        track.mute = False
    aims = {f'{side} {part}': measure_aim(heads, side, part) for side in 'LR' for part in (*ARM_PARTS, *LEG_PARTS)}
    return Guard(rotations, open_rotations, world, heads, heads[TARGET_PELVIS], aims)


def measure_aim(heads, side, part):
    along = heads[name_bone(f'{side} {TIPS[part]}')] - heads[name_bone(f'{side} {part}')]
    return along.normalized()


def find_parent_world(rig, world, bone):
    return world[bone.parent.name] if bone.parent else rig.matrix_world.to_quaternion()


def point(side, aim):
    """(out, forward, up) of one side, as a direction in the world; the models face -y."""
    out, forward, up = aim
    return Vector((SIDES['.' + side] * out, -forward, up)).normalized()


def turn_about(axis, degrees):
    return Quaternion(axis, math.radians(degrees))


def bake_fight(rig, guard, bones, name, keys):
    action = bpy.data.actions.new(name)
    rig.animation_data.action = action
    fps = bpy.context.scene.render.fps
    previous = {}
    for frame in range(round(keys[-1].at * fps) + 1):
        start, end, share = find_span(keys, frame / fps)
        key_pose(rig, guard, bones, mix_poses(guard, start, end, share), previous, frame)
    return action


def find_span(keys, seconds):
    for start, end in zip(keys, keys[1:]):
        if seconds <= end.at:
            share = max(0.0, (seconds - start.at) / (end.at - start.at))
            return start.pose, end.pose, share * share * (3 - 2 * share)
    return keys[-1].pose, keys[-1].pose, 0.0


@dataclass
class Blend:
    """A pose between two key poses, with every direction in the world."""
    drop: float
    shift: float
    turn: float
    twist: float
    lean: float
    bend: float
    nod: float
    tip: float
    open_hands: float
    arms: dict          # only the limbs a key pose asks for; the rest stay as in the guard
    legs: dict
    feet: dict          # where a standing foot is put


def mix(first, second, share):
    return first + (second - first) * share


def mix_poses(guard, start, end, share):
    numbers = {name: mix(getattr(start, name), getattr(end, name), share)
               for name in ('drop', 'shift', 'turn', 'twist', 'lean', 'bend', 'nod', 'tip', 'open_hands')}
    arms = {limb: mix_aim(guard, start, end, limb, share) for limb in list_asked(start, end, ARM_PARTS)}
    legs = {limb: mix_aim(guard, start, end, limb, share) for limb in list_asked(start, end, LEG_PARTS)}
    feet = {side: mix(place_foot(guard, start, side), place_foot(guard, end, side), share) for side in 'LR'}
    return Blend(**numbers, arms=arms, legs=legs, feet=feet)


def list_asked(start, end, parts):
    return [limb for limb in {**start.limbs, **end.limbs} if limb.split()[1] in parts]


def mix_aim(guard, start, end, limb, share):
    return mix(find_aim(guard, start, limb), find_aim(guard, end, limb), share).normalized()


def find_aim(guard, pose, limb):
    side = limb.split()[0]
    return point(side, pose.limbs[limb]) if limb in pose.limbs else guard.aims[limb]


def place_foot(guard, pose, side):
    out, forward, up = pose.feet.get(side, (0, 0, 0))
    return guard.heads[name_bone(f'{side} Foot')] + Vector((SIDES['.' + side] * out, -forward, up))


def key_pose(rig, guard, bones, blend, previous, frame):
    world, heads = {}, {}
    pelvis = guard.pelvis + Vector((0, -blend.shift, -blend.drop))
    for bone in order_bones(rig):
        world[bone.name] = pose_bone(rig, guard, bones, bone, blend, world, heads, pelvis)
    # the whole body tips about the hips, which carries everything below them along
    world = {name: turn_about(SIDEWAYS_AXIS, -blend.tip) @ rotation for name, rotation in world.items()}
    for bone in order_bones(rig):
        if bone.name in bones:
            parent_world = find_parent_world(rig, world, bone)
            rotation = measure_local_rest(bone).inverted() @ parent_world.inverted() @ world[bone.name]
            key_rotation(rig.pose.bones[bone.name], rotation, previous, frame)
    key_hips(rig, pelvis, frame)


def key_hips(rig, pelvis, frame):
    rest = rig.matrix_world @ rig.data.bones[TARGET_PELVIS].head_local
    hips = rig.pose.bones[TARGET_PELVIS]
    hips.location = measure_pelvis_location(rig, pelvis - rest)
    hips.keyframe_insert('location', frame=frame)


def turn_chest(blend):
    return turn_about(UP_AXIS, blend.twist) @ turn_about(SIDEWAYS_AXIS, blend.lean) @ turn_about(FORWARD_AXIS, blend.bend)


def pose_bone(rig, guard, bones, bone, blend, world, heads, pelvis):
    """The bone's rotation in the world. Records where it starts, for the knees to reach from."""
    part, side = split_side(bone.name)
    side = side.removeprefix('.')
    parent_world = find_parent_world(rig, world, bone)
    heads[bone.name] = locate_head(rig, bone, world, heads, pelvis)
    local = guard.rotations[bone.name]
    if part.startswith('Finger'):
        local = local.slerp(guard.open_rotations[bone.name], blend.open_hands)
    carried = parent_world @ local
    turned = turn_about(UP_AXIS, blend.turn)
    if part == 'Pelvis':
        return turned @ guard.world[bone.name]
    if part in SPINE:
        return Quaternion().slerp(turn_chest(blend), 1 / len(SPINE)) @ carried
    if part in NECK:
        return turn_about(SIDEWAYS_AXIS, blend.nod / len(NECK)) @ carried
    if side and part in LEG_PARTS:
        return pose_leg(rig, guard, bones, bone, blend, heads, turned)
    limb = f'{side} {part}'
    if side and limb in blend.arms:
        return aim_bone(rig, bones, bone, carried, turn_chest(blend) @ turned @ blend.arms[limb])
    return carried


def locate_head(rig, bone, world, heads, pelvis):
    if bone.name == TARGET_PELVIS:
        return pelvis
    if not bone.parent or bone.parent.name not in heads:
        return rig.matrix_world @ bone.head_local
    offset = bone.parent.matrix_local.inverted() @ bone.head_local
    return heads[bone.parent.name] + world[bone.parent.name] @ (offset * rig.matrix_world.to_scale().x)


def pose_leg(rig, guard, bones, bone, blend, heads, turned):
    """A leg with directions of its own goes where they say; any other reaches for its standing foot."""
    part, side = split_side(bone.name)
    side = side.removeprefix('.')
    limb = f'{side} {part}'
    carried = turned @ guard.world[bone.name]
    if limb in blend.legs:
        return aim_bone(rig, bones, bone, carried, turned @ blend.legs[limb])
    if any(name.startswith(side) for name in blend.legs):
        return carried
    if part == 'Foot':
        return guard.world[bone.name]
    return aim_bone(rig, bones, bone, guard.world[bone.name], reach_for_foot(rig, guard, side, part, blend, heads, turned))


def measure_length(rig, first, second):
    return (rig.matrix_world @ rig.data.bones[first].head_local - rig.matrix_world @ rig.data.bones[second].head_local).length


def reach_for_foot(rig, guard, side, part, blend, heads, turned):
    """Which way the thigh or the calf points for the ankle to land on its spot."""
    thigh, calf, foot = (name_bone(f'{side} {name}') for name in LEG_PARTS)
    upper, lower = measure_length(rig, thigh, calf), measure_length(rig, calf, foot)
    ankle = blend.feet[side]
    hip = heads[thigh]
    towards = ankle - hip
    distance = min(max(towards.length, abs(upper - lower) + 0.001), upper + lower - 0.001)
    towards.normalize()
    if part == 'Calf':
        return (ankle - heads[calf]).normalized()
    # the knee stays on the side it bent to in the guard, turning with the hips
    bent = turned @ (guard.heads[calf] - (guard.heads[thigh] + guard.heads[foot]) / 2)
    bent = (bent - towards * bent.dot(towards)).normalized()
    along = (upper ** 2 + distance ** 2 - lower ** 2) / (2 * upper * distance)
    return (towards * along + bent * math.sqrt(max(0.0, 1 - along ** 2))).normalized()
