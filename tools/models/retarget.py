"""Copies clips of the Quaternius Universal Animation Library onto a 3ds Max Biped armature.

Every bone takes the rotation its source bone has turned away from the library's T pose,
after its limb has been aimed the same way as the source limb in that pose.
"""

from dataclasses import dataclass

import bpy
from mathutils import Quaternion

# bones that keep their own rest direction
UNAIMED = ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck')
# the hand points along its middle finger, not along whichever finger comes first
AIM_CHILD = {'Hand': 'Finger2'}
TARGET_PELVIS = 'Bip01 Pelvis'
REST_CLIP = 'A_TPose'


@dataclass(frozen=True)
class Naming:
    """What a library calls the bones of a Biped."""
    spine: dict         # Biped part to library bone
    limbs: dict         # Biped part to library part
    fingers: tuple      # thumb first
    sides: dict         # Biped side to library suffix
    limb: str           # filled with part and side
    finger: str         # filled with part, joint and side


# Universal Animation Library 1
RIGIFY = Naming(
    spine={'Pelvis': 'DEF-hips', 'Spine': 'DEF-spine.001', 'Spine1': 'DEF-spine.002', 'Spine2': 'DEF-spine.003',
           'Neck': 'DEF-neck', 'Head': 'DEF-head'},
    limbs={'Clavicle': 'shoulder', 'UpperArm': 'upper_arm', 'Forearm': 'forearm', 'Hand': 'hand',
           'Thigh': 'thigh', 'Calf': 'shin', 'Foot': 'foot', 'Toe0': 'toe'},
    fingers=('thumb', 'f_index', 'f_middle', 'f_ring', 'f_pinky'),
    sides={'.L': '.L', '.R': '.R'},
    limb='DEF-{part}{side}',
    finger='DEF-{part}.0{joint}{side}',
)

# Universal Animation Library 2
MANNEQUIN = Naming(
    spine={'Pelvis': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03',
           'Neck': 'neck_01', 'Head': 'Head'},
    limbs={'Clavicle': 'clavicle', 'UpperArm': 'upperarm', 'Forearm': 'lowerarm', 'Hand': 'hand',
           'Thigh': 'thigh', 'Calf': 'calf', 'Foot': 'foot', 'Toe0': 'ball'},
    fingers=('thumb', 'index', 'middle', 'ring', 'pinky'),
    sides={'.L': '_l', '.R': '_r'},
    limb='{part}{side}',
    finger='{part}_0{joint}{side}',
)


@dataclass(frozen=True)
class Cut:
    """A stretch of a library clip, in its frames."""
    source: str
    first: int = 0
    last: int = None    # to the end


@dataclass
class Binding:
    source: str
    source_reference: Quaternion
    target_reference: Quaternion


@dataclass
class Library:
    armature: bpy.types.Object
    objects: list
    actions: list


def retarget(rig, path, naming, clips):
    """Gives the rig one NLA track per clip and returns the names of the bones it animates.

    Each clip is a list of cuts, played one after the other; each starts where the one before ended.
    """
    library = import_library(path)
    pairs = pair_bones(rig, library.armature, naming)
    bindings = bind_bones(rig, library, pairs)
    baked = {name: bake_clip(rig, library, bindings, name, cuts) for name, cuts in clips.items()}
    remove_library(library)
    add_tracks(rig, baked)
    return list(pairs)


def split_side(bone_name):
    name = bone_name.removeprefix('Bip01 ')
    if name[:2] in ('L ', 'R '):
        return name[2:], '.' + name[0]
    return name, ''


def name_source_bone(bone_name, naming):
    name, side = split_side(bone_name)
    if name in naming.spine:
        return naming.spine[name]
    if name in naming.limbs:
        return naming.limb.format(part=naming.limbs[name], side=naming.sides[side])
    if name.startswith('Finger'):
        # Biped numbers fingers Finger0, Finger01, Finger02: thumb first, then the joint
        digits = name.removeprefix('Finger')
        joint = int(digits[1:] or 0) + 1
        return naming.finger.format(part=naming.fingers[int(digits[0])], joint=joint, side=naming.sides[side])
    return None


def import_library(path):
    objects_before = set(bpy.data.objects)
    actions_before = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects = [item for item in bpy.data.objects if item not in objects_before]
    armature = next(item for item in objects if item.type == 'ARMATURE')
    actions = [action for action in bpy.data.actions if action not in actions_before]
    armature.animation_data_create()
    for track in list(armature.animation_data.nla_tracks):
        armature.animation_data.nla_tracks.remove(track)
    return Library(armature, objects, actions)


def pair_bones(rig, source, naming):
    pairs = {}
    for bone in rig.data.bones:
        name = name_source_bone(bone.name, naming)
        if name and name in source.pose.bones:
            pairs[bone.name] = name
    return pairs


def play(library, clip_name):
    action = next(action for action in library.actions if action.name == clip_name)
    library.armature.animation_data.action = action
    library.armature.animation_data.action_slot = action.slots[0]
    return action


def rotate_to_world(armature, matrix):
    return (armature.matrix_world @ matrix).to_quaternion()


def bind_bones(rig, library, pairs):
    play(library, REST_CLIP)
    bpy.context.scene.frame_set(1)
    return {target: bind_bone(rig, library.armature, pairs, target) for target in pairs}


def bind_bone(rig, source, pairs, target):
    source_name = pairs[target]
    source_reference = rotate_to_world(source, source.pose.bones[source_name].matrix)
    target_reference = rotate_to_world(rig, rig.data.bones[target].matrix_local)
    child = find_aim_child(rig, pairs, target)
    if child:
        own = rig.matrix_world.to_3x3() @ (rig.data.bones[child].head_local - rig.data.bones[target].head_local)
        wanted = source.matrix_world.to_3x3() @ (source.pose.bones[pairs[child]].head - source.pose.bones[source_name].head)
        target_reference = own.rotation_difference(wanted) @ target_reference
    return Binding(source_name, source_reference, target_reference)


def find_aim_child(rig, pairs, target):
    name, _ = split_side(target)
    if name in UNAIMED:
        return None
    children = [child.name for child in rig.data.bones[target].children if child.name in pairs]
    preferred = AIM_CHILD.get(name)
    return next((child for child in children if split_side(child)[0] == preferred), children[0] if children else None)


def order_bones(rig):
    """Parents before their children."""
    roots = [bone for bone in rig.data.bones if not bone.parent]
    return [bone for root in roots for bone in (root, *root.children_recursive)]


def measure_local_rest(bone):
    if bone.parent:
        return (bone.parent.matrix_local.inverted() @ bone.matrix_local).to_quaternion()
    return bone.matrix_local.to_quaternion()


def bake_clip(rig, library, bindings, name, cuts):
    action = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = action
    previous = {}
    for frame, (source_clip, source_frame) in enumerate(list_frames(library, cuts)):
        play(library, source_clip)
        bpy.context.scene.frame_set(source_frame)
        key_rotations(rig, library.armature, bindings, previous, frame)
        key_pelvis(rig, library.armature, bindings[TARGET_PELVIS].source, frame)
    return action


def list_frames(library, cuts):
    frames = []
    for index, cut in enumerate(cuts):
        first, last = (round(frame) for frame in play(library, cut.source).frame_range)
        last = last if cut.last is None else first + cut.last
        # the first frame of a following cut is the pose the one before ended in
        start = first + cut.first + (1 if index else 0)
        frames.extend((cut.source, frame) for frame in range(start, last + 1))
    return frames


def key_rotations(rig, source, bindings, previous, frame):
    world = {}
    for bone in order_bones(rig):
        parent_world = world[bone.parent.name] if bone.parent else rig.matrix_world.to_quaternion()
        local_rest = measure_local_rest(bone)
        binding = bindings.get(bone.name)
        if not binding:
            world[bone.name] = parent_world @ local_rest
            continue
        posed = rotate_to_world(source, source.pose.bones[binding.source].matrix)
        world[bone.name] = posed @ binding.source_reference.inverted() @ binding.target_reference
        rotation = local_rest.inverted() @ parent_world.inverted() @ world[bone.name]
        key_rotation(rig.pose.bones[bone.name], rotation, previous, frame)


def key_rotation(pose_bone, rotation, previous, frame):
    # the same rotation has two quaternions; keep the one nearest the previous key
    if pose_bone.name in previous and previous[pose_bone.name].dot(rotation) < 0:
        rotation.negate()
    previous[pose_bone.name] = rotation.copy()
    pose_bone.rotation_mode = 'QUATERNION'
    pose_bone.rotation_quaternion = rotation
    pose_bone.keyframe_insert('rotation_quaternion', frame=frame)


def key_pelvis(rig, source, source_pelvis, frame):
    source_rest = source.matrix_world @ source.data.bones[source_pelvis].head_local
    source_posed = source.matrix_world @ source.pose.bones[source_pelvis].head
    target_rest = rig.matrix_world @ rig.data.bones[TARGET_PELVIS].head_local
    offset = (source_posed - source_rest) * (target_rest.z / source_rest.z)
    pose_bone = rig.pose.bones[TARGET_PELVIS]
    pose_bone.location = measure_pelvis_location(rig, offset)
    pose_bone.keyframe_insert('location', frame=frame)


def measure_pelvis_location(rig, offset):
    """The pose location that moves the pelvis by a world space offset from its rest."""
    in_rig = rig.matrix_world.to_3x3().inverted() @ offset
    return rig.data.bones[TARGET_PELVIS].matrix_local.to_3x3().inverted() @ in_rig


def remove_library(library):
    for item in library.objects:
        bpy.data.objects.remove(item, do_unlink=True)
    for action in library.actions:
        bpy.data.actions.remove(action)


def add_tracks(rig, baked):
    rig.animation_data.action = None
    for name, action in baked.items():
        track = rig.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, action)
