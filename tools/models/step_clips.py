"""The stepping loops of a fighter who stays facing one way while moving another: sideways and
backwards, in the guard. The planted foot travels against the body's way at the clip's pace, so it
holds its spot on the ground when the clip is played at the speed of the body (view/fighter/clips.js).
"""

import math
from dataclasses import dataclass

import bpy
from mathutils import Vector

from fight_clips import key_pose, mix_poses, read_guard
from fight_poses import Pose
from retarget import add_tracks

PHASES = {'L': 0.0, 'R': 0.5}    # share of the cycle one foot is behind the other


@dataclass(frozen=True)
class Gait:
    way: tuple          # (left, forward): where the body goes
    seconds: float      # one cycle, a step of each foot
    pace: float         # metres a second the body covers at this speed of the clip
    planted: float      # share of the cycle a foot is on the ground
    lift: float         # metres the swinging foot rises
    bounce: float       # metres the hips rise between two steps
    pose: Pose          # the upper body, how far the hips sink and where the feet step round


# the feet are set a little apart, so that the one passing does not clip the other
APART = {'L': (0.05, 0, 0), 'R': (0.07, 0, 0)}
# backwards the stagger of the guard is taken in, so that neither foot has to reach too far behind
UNDER = {'L': (0.02, -0.11, 0), 'R': (0.04, 0.15, 0)}

GAITS = {
    'strafeLeft': Gait((1, 0), 0.6, 4.2, 0.22, 0.14, 0.035, Pose(drop=0.13, lean=8, bend=6, feet=APART)),
    'strafeRight': Gait((-1, 0), 0.6, 4.2, 0.22, 0.14, 0.035, Pose(drop=0.13, lean=8, bend=-6, feet=APART)),
    'backpedal': Gait((0, -1), 0.6, 4.5, 0.24, 0.24, 0.04, Pose(drop=0.12, lean=13, nod=-4, feet=UNDER)),
}


def author_steps(rig, bones):
    """Gives the rig one NLA track per stepping clip, keying the same bones as the other clips."""
    guard = read_guard(rig)
    bones = set(bones)
    add_tracks(rig, {name: bake_steps(rig, guard, bones, name, gait) for name, gait in GAITS.items()})


def bake_steps(rig, guard, bones, name, gait):
    action = bpy.data.actions.new(name)
    rig.animation_data.action = action
    frames = round(gait.seconds * bpy.context.scene.render.fps)
    previous = {}
    # the last frame repeats the first, which closes the loop
    for frame in range(frames + 1):
        key_pose(rig, guard, bones, pose_step(guard, gait, frame % frames / frames), previous, frame)
    return action


def pose_step(guard, gait, cycle):
    """The whole body at this share of the cycle."""
    blend = mix_poses(guard, gait.pose, gait.pose, 0.0)
    for side, phase in PHASES.items():
        blend.feet[side] = blend.feet[side] + offset_foot(gait, (cycle + phase) % 1)
    # lowest in the middle of a planted stretch, one for each foot
    blend.drop -= gait.bounce * (1 - math.cos(4 * math.pi * (cycle - gait.planted / 2))) / 2
    return blend


def offset_foot(gait, cycle):
    """Where a foot is from its place in the stance: planted first, then swung back to the front."""
    half = gait.pace * gait.seconds * gait.planted / 2
    if cycle < gait.planted:
        along, up = half - 2 * half * cycle / gait.planted, 0.0
    else:
        swung = (cycle - gait.planted) / (1 - gait.planted)
        eased = swung * swung * (3 - 2 * swung)
        along, up = -half + 2 * half * eased, gait.lift * math.sin(math.pi * swung)
    left, forward = gait.way
    # the models face -y, with their left towards +x
    return Vector((left * along, -forward * along, up))
