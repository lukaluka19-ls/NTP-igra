"""The fighting clips the libraries have no fitting take for, as key poses. A key pose says what
differs from the guard of the jab. Limbs point (out, forward, up): out is away from the other side
of the body, forward is where the face looks.
"""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Pose:
    drop: float = 0         # metres the hips sink
    shift: float = 0        # metres the hips move forward
    turn: float = 0         # degrees the hips turn to the body's left
    twist: float = 0        # degrees the chest turns further that way
    lean: float = 0         # degrees the chest tips forward
    bend: float = 0         # degrees the chest tips to the body's left
    nod: float = 0          # degrees the chin goes down
    tip: float = 0          # degrees the whole body tips back about the hips
    open_hands: bool = False
    limbs: dict = field(default_factory=dict)     # 'L UpperArm' and so on; a leg left out stands
    feet: dict = field(default_factory=dict)      # 'L': (out, forward, up) metres a standing foot steps


@dataclass(frozen=True)
class Key:
    at: float               # seconds
    pose: Pose


def mirror(limbs):
    """The same directions for both sides."""
    return {f'{side} {part}': aim for part, aim in limbs.items() for side in ('L', 'R')}


GUARD = Pose()

# The blows. The view lines up the stretch in which the limb is out with the ticks in which it hits
# (view/fighter/clips.js).

HOOK_WIND = Pose(
    drop=0.05, turn=10, twist=30, bend=8,
    limbs={'L UpperArm': (1, -0.1, -0.15), 'L Forearm': (0.15, 1, 0.2)},
)
HOOK_OUT = Pose(
    drop=0.04, shift=0.08, turn=-6, twist=-12, lean=8,
    limbs={'L UpperArm': (1, 0.3, 0.2), 'L Forearm': (-0.65, 0.75, 0.1)},
)
HOOK_THROUGH = Pose(
    drop=0.04, shift=0.08, turn=-10, twist=-22, lean=8,
    limbs={'L UpperArm': (0.9, 0.55, 0.2), 'L Forearm': (-0.9, 0.45, 0.05)},
)

# a leg points against the hips, so the more they turn the further out it has to point
KICK_CHAMBER = Pose(
    turn=35, bend=14, lean=-6,
    limbs={'R Thigh': (0.75, 0.6, -0.15), 'R Calf': (0.3, -0.65, -0.7), 'R Foot': (0.2, -0.3, -1)},
)
KICK_OUT = Pose(
    turn=55, twist=-15, bend=30, lean=-10,
    limbs={'R Thigh': (0.85, 0.5, 0.15), 'R Calf': (0.8, 0.6, 0.18), 'R Foot': (0.6, 0.8, -0.15),
           'R UpperArm': (0.7, -0.4, -0.6), 'R Forearm': (0.4, -0.2, -0.8)},
)

# the kicks of a string. The right leg sweeps at the shin, the left one is thrust out, the right one
# goes for the head
BALANCING = {'R UpperArm': (0.7, -0.4, -0.6), 'R Forearm': (0.4, -0.2, -0.8)}
LOW_CHAMBER = Pose(
    drop=0.06, turn=15, bend=6,
    limbs={'R Thigh': (0.45, 0.1, -0.9), 'R Calf': (0.3, -0.75, -0.6), 'R Foot': (0.2, -0.3, -1)},
)
LOW_OUT = Pose(
    drop=0.1, turn=45, twist=-15, bend=14, lean=6,
    limbs={'R Thigh': (0.75, 0.5, -0.62), 'R Calf': (0.72, 0.6, -0.55), 'R Foot': (0.55, 0.8, -0.3), **BALANCING},
)
THRUST_CHAMBER = Pose(
    turn=-8, lean=4,
    limbs={'L Thigh': (0.1, 0.9, 0.35), 'L Calf': (0.05, -0.1, -1), 'L Foot': (0.05, 0.9, 0.1)},
)
THRUST_OUT = Pose(
    shift=0.1, turn=-12, lean=-20, nod=-14,
    limbs={'L Thigh': (0.12, 1, 0.04), 'L Calf': (0.08, 1, 0.08), 'L Foot': (0.05, 0.35, 0.95),
           'L UpperArm': (0.6, -0.3, -0.7), 'L Forearm': (0.3, 0.3, -0.8)},
)
HIGH_CHAMBER = Pose(
    turn=45, bend=24, lean=-6,
    limbs={'R Thigh': (0.85, 0.5, 0.25), 'R Calf': (0.2, -0.75, -0.3), 'R Foot': (0.2, -0.5, -0.8)},
)
HIGH_OUT = Pose(
    drop=-0.03, turn=62, twist=-20, bend=48, lean=-14,
    limbs={'R Thigh': (0.82, 0.42, 0.76), 'R Calf': (0.78, 0.52, 0.86), 'R Foot': (0.6, 0.8, 0.3), **BALANCING},
)
# those that end one: up through the chin, round with the heel, and down from above the head
RISING_LOW = Pose(
    drop=0.16, lean=16,
    limbs={'R Thigh': (0.08, 0.1, -1), 'R Calf': (0.05, -0.8, -0.6), 'R Foot': (0.05, 0, -1)},
)
RISING_OUT = Pose(
    drop=-0.03, shift=0.08, lean=-20, nod=-10, open_hands=True,
    limbs={'R Thigh': (0.06, 0.78, 0.64), 'R Calf': (0.04, 0.72, 0.72), 'R Foot': (0, 0.5, 0.9),
           **mirror({'UpperArm': (0.8, -0.35, -0.4), 'Forearm': (0.6, 0.1, -0.5)})},
)
RISING_THROUGH = Pose(
    drop=-0.06, shift=0.14, lean=-30, nod=-20, open_hands=True,
    limbs={'R Thigh': (0.06, 0.7, 0.74), 'R Calf': (0.04, 0.65, 0.79), 'R Foot': (0, 0.2, 1),
           **mirror({'UpperArm': (0.85, -0.3, -0.2), 'Forearm': (0.7, 0.1, -0.3)})},
)
HEEL_CHAMBER = Pose(
    drop=0.04, turn=40, bend=20,
    limbs={'R Thigh': (0.7, 0.5, 0.1), 'R Calf': (-0.2, -0.7, -0.5), 'R Foot': (0.1, 0.2, -1)},
)
HEEL_OUT = Pose(
    turn=80, twist=-35, bend=42, lean=0,
    limbs={'R Thigh': (1, 0.12, 0.32), 'R Calf': (1, 0.12, 0.36), 'R Foot': (0.2, 1, 0.1),
           'L UpperArm': (0.4, 0.6, -0.5), 'L Forearm': (-0.2, 0.8, 0.4), **BALANCING},
)
AXE_RAISED = Pose(
    drop=-0.05, shift=0.18, lean=-20, nod=-6,
    limbs={'R Thigh': (0.1, 0.76, 0.68), 'R Calf': (0.05, 0.72, 0.72), 'R Foot': (0, 0.2, 1),
           **mirror({'UpperArm': (0.7, 0.2, -0.5), 'Forearm': (0.4, 0.6, 0.5)})},
)
AXE_DROPPED = Pose(
    drop=0.05, shift=0.08, lean=14, nod=8,
    limbs={'R Thigh': (0.1, 0.92, -0.38), 'R Calf': (0.05, 0.92, -0.42), 'R Foot': (0, 0.7, 0.7),
           **mirror({'UpperArm': (0.6, -0.5, -0.6), 'Forearm': (0.4, 0.1, -0.8)})},
)

# the arms follow the chest, so they point against it where it is turned far
SMASH_COCKED = Pose(
    drop=0.14, turn=-25, twist=-35, lean=-4, bend=-8,
    limbs={'R UpperArm': (0.8, -0.45, 0.1), 'R Forearm': (0.2, 0.25, 0.95),
           'L UpperArm': (0.75, 0.55, -0.2), 'L Forearm': (0.5, 0.8, 0.3)},
    feet={'L': (0.04, 0.12, 0), 'R': (0.06, -0.08, 0)},
)
SMASH_OUT = Pose(
    drop=0.14, shift=0.18, turn=15, twist=22, lean=22, nod=-10,
    limbs={'R UpperArm': (0.4, 0.85, 0.4), 'R Forearm': (0.45, 0.8, 0.45),
           'L UpperArm': (0.6, -0.55, -0.6), 'L Forearm': (0.2, 0.5, 0.7)},
    feet={'L': (0.04, 0.12, 0), 'R': (0.06, -0.08, 0)},
)
SMASH_THROUGH = Pose(
    drop=0.17, shift=0.2, turn=20, twist=32, lean=30, nod=-14,
    limbs={'R UpperArm': (0.3, 0.9, 0.2), 'R Forearm': (0.15, 0.95, 0.2),
           'L UpperArm': (0.6, -0.55, -0.6), 'L Forearm': (0.2, 0.5, 0.7)},
    feet={'L': (0.04, 0.12, 0), 'R': (0.06, -0.08, 0)},
)

SHOOT_WIND = Pose(
    drop=0.12, twist=-40, lean=8, open_hands=True,
    limbs={'L UpperArm': (-0.35, 0.45, -0.8), 'L Forearm': (-0.95, 0.35, -0.1),
           'R UpperArm': (0.35, -0.55, -0.75), 'R Forearm': (-0.05, 1, -0.15)},
    feet={'L': (0.05, 0.1, 0), 'R': (0.05, -0.1, 0)},
)
SHOOT_OUT = Pose(
    drop=0.12, shift=0.06, lean=14, nod=-6, open_hands=True,
    limbs=mirror({'UpperArm': (-0.05, 1, -0.1), 'Forearm': (-0.22, 1, 0.06), 'Hand': (-0.05, 0.7, 0.7)}),
    feet={'L': (0.05, 0.1, 0), 'R': (0.05, -0.1, 0)},
)

# the reactions

HEAD_SNAPPED = Pose(
    shift=-0.1, twist=20, lean=-22, nod=-40, open_hands=True,
    limbs={'L UpperArm': (0.75, 0.15, -0.65), 'L Forearm': (0.55, 0.65, -0.1),
           'R UpperArm': (0.55, -0.3, -0.75), 'R Forearm': (0.45, 0.35, -0.5)},
)
HEAD_ROLLING = Pose(
    shift=-0.06, twist=10, lean=-10, nod=-20,
    limbs={'L UpperArm': (0.5, 0.2, -0.8), 'L Forearm': (0.15, 0.85, 0.1),
           'R UpperArm': (0.35, 0, -0.9), 'R Forearm': (0.1, 0.8, 0)},
)
FOLDED = Pose(
    drop=0.14, shift=-0.16, lean=42, nod=18,
    limbs=mirror({'UpperArm': (0.2, 0.2, -1), 'Forearm': (-0.6, 0.8, -0.05)}),
)
FOLDING_BACK = Pose(
    drop=0.07, shift=-0.08, lean=20, nod=8,
    limbs=mirror({'UpperArm': (0.2, 0.25, -0.95), 'Forearm': (-0.4, 0.75, 0.45)}),
)
# struck in the back: the chest is driven forward and the head left behind
BACK_STRUCK = Pose(
    shift=0.14, lean=22, nod=-26, open_hands=True,
    limbs=mirror({'UpperArm': (0.7, -0.45, -0.55), 'Forearm': (0.5, 0.1, -0.6)}),
)
BACK_ROLLING = Pose(
    shift=0.07, lean=11, nod=-10,
    limbs=mirror({'UpperArm': (0.45, -0.1, -0.85), 'Forearm': (0.2, 0.7, -0.1)}),
)
# knocked to a side: the arm on that side drops and the other one flies up
KNOCKED_LEFT = Pose(
    drop=0.05, bend=30, twist=10, nod=8, open_hands=True,
    limbs={'L UpperArm': (0.35, 0.1, -0.95), 'L Forearm': (0.2, 0.45, -0.85),
           'R UpperArm': (0.95, 0.1, 0.1), 'R Forearm': (0.6, 0.55, 0.5)},
)
ROLLING_LEFT = Pose(
    drop=0.02, bend=14, twist=5, nod=4,
    limbs={'L UpperArm': (0.3, 0.1, -0.95), 'L Forearm': (0.1, 0.8, -0.2),
           'R UpperArm': (0.6, 0.15, -0.5), 'R Forearm': (0.2, 0.8, 0.4)},
)
KNOCKED_RIGHT = Pose(
    drop=0.05, bend=-30, twist=-10, nod=8, open_hands=True,
    limbs={'R UpperArm': (0.35, 0.1, -0.95), 'R Forearm': (0.2, 0.45, -0.85),
           'L UpperArm': (0.95, 0.1, 0.1), 'L Forearm': (0.6, 0.55, 0.5)},
)
ROLLING_RIGHT = Pose(
    drop=0.02, bend=-14, twist=-5, nod=4,
    limbs={'R UpperArm': (0.3, 0.1, -0.95), 'R Forearm': (0.1, 0.8, -0.2),
           'L UpperArm': (0.6, 0.15, -0.5), 'L Forearm': (0.2, 0.8, 0.4)},
)
# from above the knees give, from below the body is stretched
CRUSHED = Pose(
    drop=0.3, lean=26, nod=38,
    limbs=mirror({'UpperArm': (0.55, 0.3, -0.75), 'Forearm': (0.25, 0.6, -0.6)}),
)
RISING_AGAIN = Pose(
    drop=0.14, lean=12, nod=16,
    limbs=mirror({'UpperArm': (0.35, 0.3, -0.9), 'Forearm': (0.05, 0.85, 0)}),
)
LIFTED = Pose(
    drop=-0.05, shift=-0.05, lean=-26, nod=-44, open_hands=True,
    limbs=mirror({'UpperArm': (0.75, 0.1, 0.25), 'Forearm': (0.45, 0.35, 0.7)}),
)
SETTLING = Pose(
    drop=-0.02, lean=-12, nod=-20,
    limbs=mirror({'UpperArm': (0.45, 0.2, -0.6), 'Forearm': (0.1, 0.8, 0.4)}),
)

GUARDING = Pose(
    drop=0.15, lean=14, nod=16,
    limbs=mirror({'UpperArm': (0.2, 0.95, -0.2), 'Forearm': (-0.8, 0.2, 0.6)}),
)

SLUMPED = dict(drop=0.1, open_hands=True,
               limbs=mirror({'UpperArm': (0.18, 0.08, -1), 'Forearm': (0.06, 0.22, -1)}))
REEL_LEFT = Pose(lean=14, bend=11, twist=8, nod=14, **SLUMPED)
REEL_BACK = Pose(lean=-6, bend=0, twist=0, nod=-22, **SLUMPED)
REEL_RIGHT = Pose(lean=14, bend=-11, twist=-8, nod=14, **SLUMPED)
REEL_FORWARD = Pose(lean=24, bend=0, twist=0, nod=26, **SLUMPED)

# knocked flying: on their back in the air, arms and legs left behind
FLAIL_ONE = Pose(
    drop=-0.14, tip=62, lean=20, nod=8, open_hands=True,
    limbs={'L UpperArm': (0.55, 0.75, 0.25), 'L Forearm': (0.25, 0.8, 0.55),
           'R UpperArm': (0.7, 0.55, -0.2), 'R Forearm': (0.35, 0.9, 0.2),
           'L Thigh': (0.18, 0.75, -0.65), 'L Calf': (0.12, 0.1, -1), 'L Foot': (0.1, 0.4, -0.9),
           'R Thigh': (0.14, 0.45, -0.9), 'R Calf': (0.1, -0.2, -1), 'R Foot': (0.1, 0.2, -1)},
)
FLAIL_TWO = Pose(
    drop=-0.14, tip=68, lean=16, nod=-4, open_hands=True,
    limbs={'L UpperArm': (0.7, 0.6, -0.1), 'L Forearm': (0.4, 0.85, 0.3),
           'R UpperArm': (0.55, 0.75, 0.15), 'R Forearm': (0.25, 0.85, 0.5),
           'L Thigh': (0.14, 0.5, -0.85), 'L Calf': (0.1, -0.2, -1), 'L Foot': (0.1, 0.2, -1),
           'R Thigh': (0.18, 0.75, -0.65), 'R Calf': (0.12, 0.15, -1), 'R Foot': (0.1, 0.4, -0.9)},
)

# the rest

POWERING = dict(
    lean=4, nod=-12,
    limbs=mirror({'UpperArm': (0.55, -0.2, -0.8), 'Forearm': (0.15, 1, -0.05)}),
    feet={'L': (0.17, 0.02, 0), 'R': (0.17, -0.02, 0)},
)
POWER_LOW = Pose(drop=0.2, **POWERING)
POWER_HIGH = Pose(drop=0.17, **POWERING)

DRINKING = Pose(
    nod=-24, lean=-5, open_hands=True,
    limbs={'R UpperArm': (0, 1, -0.12), 'R Forearm': (-0.6, 0.3, 0.74),
           'L UpperArm': (0.16, 0, -1), 'L Forearm': (0.08, 0.25, -1)},
)
GULPING = Pose(
    nod=-34, lean=-9, open_hands=True,
    limbs={'R UpperArm': (0, 1, 0.04), 'R Forearm': (-0.6, 0.26, 0.76),
           'L UpperArm': (0.16, 0, -1), 'L Forearm': (0.08, 0.25, -1)},
)

# flying after a launched body with a fist drawn back; the view leans it into the flight
CHASING = dict(
    twist=-18, nod=-22,
    limbs={'L UpperArm': (0.18, 0.95, -0.25), 'L Forearm': (-0.05, 1, 0.1),
           'R UpperArm': (0.55, -0.7, -0.25), 'R Forearm': (0.1, 0.2, 0.95),
           'L Thigh': (0.07, -0.2, -1), 'L Calf': (0.05, -0.55, -0.85), 'L Foot': (0.04, -0.2, -1),
           'R Thigh': (0.07, 0.3, -0.95), 'R Calf': (0.05, -0.65, -0.75), 'R Foot': (0.04, -0.3, -0.95)},
)
CHASE_ONE = Pose(drop=-0.14, lean=10, **CHASING)
CHASE_TWO = Pose(drop=-0.17, lean=13, **CHASING)

# before and after the fight

# fists knocked together in front of the chest, the entrance
RELAXED = Pose(
    nod=6,
    limbs=mirror({'UpperArm': (0.28, 0, -1), 'Forearm': (0.12, 0.2, -1)}),
)
FISTS_APART = Pose(
    drop=0.04, lean=-6, nod=-8,
    limbs=mirror({'UpperArm': (0.9, 0.1, -0.35), 'Forearm': (0.25, 0.75, 0.55)}),
    feet={'L': (0.08, 0, 0), 'R': (0.08, 0, 0)},
)
FISTS_MET = Pose(
    drop=0.1, lean=10, nod=10,
    limbs=mirror({'UpperArm': (0.75, 0.6, -0.4), 'Forearm': (-0.9, 0.55, 0.15)}),
    feet={'L': (0.08, 0, 0), 'R': (0.08, 0, 0)},
)

# the winner: the right fist to the sky
GATHERING = Pose(
    drop=0.14, lean=12, nod=10,
    limbs={'R UpperArm': (0.35, -0.3, -0.9), 'R Forearm': (0, 0.9, 0.1),
           'L UpperArm': (0.35, -0.3, -0.9), 'L Forearm': (0, 0.9, 0.1)},
    feet={'L': (0.09, 0, 0), 'R': (0.09, 0, 0)},
)
RAISED = dict(lean=-8, nod=-14, feet={'L': (0.09, 0, 0), 'R': (0.09, 0, 0)})
FIST_HIGH = Pose(
    limbs={'R UpperArm': (0.35, 0.15, 1), 'R Forearm': (0.02, 0.15, 1),
           'L UpperArm': (0.6, -0.1, -0.8), 'L Forearm': (-0.35, 0.8, -0.3)}, **RAISED,
)
FIST_PUMPED = Pose(
    limbs={'R UpperArm': (0.75, 0.3, 0.45), 'R Forearm': (-0.05, 0.3, 1),
           'L UpperArm': (0.6, -0.1, -0.8), 'L Forearm': (-0.35, 0.8, -0.3)}, **RAISED,
)

# the beaten: sagging, then bent over with the arms hanging. The arms turn with the chest, so they
# point forward against its lean to hang down.
SAGGING = Pose(
    drop=0.08, lean=16, nod=22, open_hands=True,
    limbs=mirror({'UpperArm': (0.2, 0.25, -1), 'Forearm': (0.05, 0.4, -1)}),
)
BEATEN = Pose(
    drop=0.17, shift=-0.08, lean=36, nod=30, open_hands=True,
    limbs=mirror({'UpperArm': (0.18, 0.7, -1), 'Forearm': (-0.05, 0.9, -1)}),
    feet={'L': (0.05, 0, 0), 'R': (0.05, 0, 0)},
)

# the signatures and supers, ready for every look in src/tenkaichi/abilities to ask for. Those of a
# move timed by the sim are spread over its ticks, so where in the clip the thing leaves matters.

# something big from over the head; it leaves a little past half way
HEFTED = Pose(
    drop=0.1, lean=-6, nod=-6, open_hands=True,
    limbs=mirror({'UpperArm': (0.4, 0.15, 1), 'Forearm': (-0.15, 0.05, 1)}),
    feet={'L': (0.1, 0.05, 0), 'R': (0.1, -0.05, 0)},
)
HEFTED_BACK = Pose(
    drop=0.08, shift=-0.06, lean=-20, nod=-10, open_hands=True,
    limbs=mirror({'UpperArm': (0.4, -0.4, 0.9), 'Forearm': (-0.1, -0.65, 0.75)}),
    feet={'L': (0.1, 0.05, 0), 'R': (0.1, -0.05, 0)},
)
HURLED = Pose(
    drop=0.12, shift=0.16, lean=24, nod=-8, open_hands=True,
    limbs=mirror({'UpperArm': (0.2, 0.9, 0.45), 'Forearm': (0, 1, 0.2)}),
    feet={'L': (0.1, 0.12, 0), 'R': (0.1, -0.05, 0)},
)
HURLED_THROUGH = Pose(
    drop=0.16, shift=0.2, lean=36, nod=-14, open_hands=True,
    limbs=mirror({'UpperArm': (0.2, 0.85, -0.4), 'Forearm': (0, 0.75, -0.65)}),
    feet={'L': (0.1, 0.12, 0), 'R': (0.1, -0.05, 0)},
)

# one hand from behind the ear; it leaves half way
PITCH_WIND = Pose(
    drop=0.08, turn=-18, twist=-30, lean=-6, open_hands=True,
    limbs={'R UpperArm': (0.65, -0.65, 0.35), 'R Forearm': (0.2, -0.15, 1),
           'L UpperArm': (0.3, 0.9, -0.1), 'L Forearm': (0, 1, 0.15)},
    feet={'L': (0.05, 0.15, 0), 'R': (0.06, -0.08, 0)},
)
PITCH_OUT = Pose(
    drop=0.1, shift=0.14, turn=12, twist=22, lean=16, open_hands=True,
    limbs={'R UpperArm': (0.3, 0.95, 0.25), 'R Forearm': (0, 1, 0.1),
           'L UpperArm': (0.6, -0.45, -0.6), 'L Forearm': (0.25, 0.4, -0.65)},
    feet={'L': (0.05, 0.15, 0), 'R': (0.06, -0.08, 0)},
)
PITCH_THROUGH = Pose(
    drop=0.13, shift=0.16, turn=18, twist=32, lean=28, open_hands=True,
    limbs={'R UpperArm': (-0.1, 0.8, -0.55), 'R Forearm': (-0.45, 0.65, -0.55),
           'L UpperArm': (0.6, -0.45, -0.6), 'L Forearm': (0.25, 0.4, -0.65)},
    feet={'L': (0.05, 0.15, 0), 'R': (0.06, -0.08, 0)},
)

# gathered wide, then thrust out with both hands half way
GATHERED_WIDE = Pose(
    drop=0.14, lean=-12, nod=-16, open_hands=True,
    limbs=mirror({'UpperArm': (1, -0.1, 0.35), 'Forearm': (0.35, 0.1, 0.95)}),
    feet={'L': (0.12, 0.04, 0), 'R': (0.12, -0.04, 0)},
)
THRUST = Pose(
    drop=0.14, shift=0.14, lean=18, nod=-8, open_hands=True,
    limbs=mirror({'UpperArm': (0.1, 1, 0), 'Forearm': (-0.12, 1, 0.08), 'Hand': (0, 0.6, 0.8)}),
    feet={'L': (0.12, 0.1, 0), 'R': (0.12, -0.08, 0)},
)

FLEXED = dict(lean=-8, nod=-8, feet={'L': (0.12, 0, 0), 'R': (0.12, 0, 0)})
FLEX_UP = Pose(
    drop=0.06, limbs=mirror({'UpperArm': (1, -0.05, 0.05), 'Forearm': (-0.15, 0.1, 1)}), **FLEXED,
)
FLEX_SQUEEZED = Pose(
    drop=0.11, limbs=mirror({'UpperArm': (1, 0.1, -0.05), 'Forearm': (-0.5, 0.2, 0.9)}), **FLEXED,
)

# a guitar: the left hand on the neck, out to the side, the right across the strings
STRUMMING = dict(
    lean=-8, twist=8,
    feet={'L': (0.14, 0.05, 0), 'R': (0.1, -0.05, 0)},
)
STRUM_UP = Pose(
    drop=0.08, nod=8,
    limbs={'L UpperArm': (0.8, 0.3, -0.55), 'L Forearm': (0.55, 0.75, 0.35),
           'R UpperArm': (0.55, 0.25, -0.8), 'R Forearm': (-0.55, 0.85, 0.35)}, **STRUMMING,
)
STRUM_DOWN = Pose(
    drop=0.11, nod=16,
    limbs={'L UpperArm': (0.8, 0.3, -0.55), 'L Forearm': (0.55, 0.75, 0.35),
           'R UpperArm': (0.55, 0.25, -0.8), 'R Forearm': (-0.45, 0.8, -0.45)}, **STRUMMING,
)

# taking hold of someone
REACHING = Pose(
    drop=0.1, shift=-0.04, lean=8, open_hands=True,
    limbs=mirror({'UpperArm': (0.8, 0.5, -0.1), 'Forearm': (0.25, 0.95, 0.15)}),
    feet={'L': (0.08, 0.1, 0), 'R': (0.08, -0.08, 0)},
)
CLUTCHING = Pose(
    drop=0.14, shift=0.2, lean=22, nod=-10,
    limbs=mirror({'UpperArm': (0.25, 0.95, 0.05), 'Forearm': (-0.55, 0.8, 0.1)}),
    feet={'L': (0.08, 0.25, 0), 'R': (0.08, -0.08, 0)},
)

# carried off and kicking
CARRIED_ONE = Pose(
    drop=-0.1, lean=-10, nod=-18, open_hands=True,
    limbs={'L UpperArm': (0.9, 0.15, 0.3), 'L Forearm': (0.5, 0.35, 0.8),
           'R UpperArm': (0.75, -0.2, -0.35), 'R Forearm': (0.5, 0.45, 0.2),
           'L Thigh': (0.12, 0.6, -0.8), 'L Calf': (0.08, -0.35, -0.95), 'L Foot': (0.05, 0, -1),
           'R Thigh': (0.1, -0.15, -1), 'R Calf': (0.08, -0.65, -0.75), 'R Foot': (0.05, -0.3, -1)},
)
CARRIED_TWO = Pose(
    drop=-0.1, lean=-4, bend=6, nod=-6, open_hands=True,
    limbs={'L UpperArm': (0.75, -0.2, -0.35), 'L Forearm': (0.5, 0.45, 0.2),
           'R UpperArm': (0.9, 0.15, 0.3), 'R Forearm': (0.5, 0.35, 0.8),
           'L Thigh': (0.1, -0.15, -1), 'L Calf': (0.08, -0.65, -0.75), 'L Foot': (0.05, -0.3, -1),
           'R Thigh': (0.12, 0.6, -0.8), 'R Calf': (0.08, -0.35, -0.95), 'R Foot': (0.05, 0, -1)},
)

# a sliding tackle: tipped back, hips low, one leg out in front
SLIDING = dict(
    tip=34, nod=26, open_hands=True,
    limbs={'L UpperArm': (0.85, 0.3, -0.2), 'L Forearm': (0.5, 0.8, 0.1),
           'R UpperArm': (0.55, -0.45, -0.75), 'R Forearm': (0.35, -0.2, -0.9),
           'L Thigh': (0.08, 0.74, -0.71), 'L Calf': (0.05, 0.76, -0.68), 'L Foot': (0.05, 0.3, 0.9),
           'R Thigh': (0.3, 0.95, 0.1), 'R Calf': (0.1, -0.45, -0.9), 'R Foot': (0.1, 0.85, -0.5)},
)
SLIDE_ONE = Pose(drop=0.57, lean=14, **SLIDING)
SLIDE_TWO = Pose(drop=0.6, lean=18, **SLIDING)

# astride something, hands on the reins
ASTRIDE = dict(
    limbs={**mirror({'UpperArm': (0.2, 0.45, -0.85), 'Forearm': (-0.3, 1, 0)}),
           **mirror({'Thigh': (0.55, 0.75, -0.4), 'Calf': (0.2, -0.2, -1), 'Foot': (0.15, 0.4, -0.9)})},
)
RIDE_ONE = Pose(drop=0.02, lean=8, **ASTRIDE)
RIDE_TWO = Pose(drop=-0.03, lean=14, nod=-6, **ASTRIDE)

CLIPS = {
    'hook': [Key(0, GUARD), Key(0.1, HOOK_WIND), Key(0.2, HOOK_OUT), Key(0.3, HOOK_THROUGH), Key(0.6, GUARD)],
    'kick': [Key(0, GUARD), Key(0.12, KICK_CHAMBER), Key(0.24, KICK_OUT), Key(0.36, KICK_OUT),
             Key(0.5, KICK_CHAMBER), Key(0.66, GUARD)],
    'lowKick': [Key(0, GUARD), Key(0.1, LOW_CHAMBER), Key(0.2, LOW_OUT), Key(0.32, LOW_OUT), Key(0.58, GUARD)],
    'midKick': [Key(0, GUARD), Key(0.12, THRUST_CHAMBER), Key(0.22, THRUST_OUT), Key(0.34, THRUST_OUT),
                Key(0.46, THRUST_CHAMBER), Key(0.62, GUARD)],
    'highKick': [Key(0, GUARD), Key(0.13, HIGH_CHAMBER), Key(0.25, HIGH_OUT), Key(0.37, HIGH_OUT),
                 Key(0.5, HIGH_CHAMBER), Key(0.68, GUARD)],
    'risingKick': [Key(0, GUARD), Key(0.14, RISING_LOW), Key(0.26, RISING_OUT), Key(0.38, RISING_THROUGH),
                   Key(0.55, RISING_THROUGH), Key(0.8, GUARD)],
    'spinKick': [Key(0, GUARD), Key(0.16, HEEL_CHAMBER), Key(0.28, HEEL_OUT), Key(0.42, HEEL_OUT),
                 Key(0.58, HEEL_CHAMBER), Key(0.76, GUARD)],
    'axeKick': [Key(0, GUARD), Key(0.14, KICK_CHAMBER), Key(0.28, AXE_RAISED), Key(0.4, AXE_DROPPED),
                Key(0.52, AXE_DROPPED), Key(0.74, GUARD)],
    'smashCharge': [Key(0, GUARD), Key(0.2, SMASH_COCKED)],
    'smash': [Key(0, SMASH_COCKED), Key(0.14, SMASH_OUT), Key(0.24, SMASH_THROUGH), Key(0.4, SMASH_THROUGH),
              Key(0.7, GUARD)],
    'shoot': [Key(0, GUARD), Key(0.15, SHOOT_WIND), Key(0.3, SHOOT_OUT), Key(0.42, SHOOT_OUT), Key(0.7, GUARD)],
    'hitHead': [Key(0, GUARD), Key(0.05, HEAD_SNAPPED), Key(0.18, HEAD_ROLLING), Key(0.4, GUARD)],
    'hitGut': [Key(0, GUARD), Key(0.05, FOLDED), Key(0.18, FOLDING_BACK), Key(0.4, GUARD)],
    'hitBack': [Key(0, GUARD), Key(0.05, BACK_STRUCK), Key(0.18, BACK_ROLLING), Key(0.4, GUARD)],
    'hitLeft': [Key(0, GUARD), Key(0.05, KNOCKED_LEFT), Key(0.18, ROLLING_LEFT), Key(0.4, GUARD)],
    'hitRight': [Key(0, GUARD), Key(0.05, KNOCKED_RIGHT), Key(0.18, ROLLING_RIGHT), Key(0.4, GUARD)],
    'hitDown': [Key(0, GUARD), Key(0.05, CRUSHED), Key(0.18, RISING_AGAIN), Key(0.4, GUARD)],
    'hitUp': [Key(0, GUARD), Key(0.05, LIFTED), Key(0.18, SETTLING), Key(0.4, GUARD)],
    'block': [Key(0, GUARD), Key(0.07, GUARDING)],
    'dazed': [Key(0, REEL_LEFT), Key(0.45, REEL_BACK), Key(0.9, REEL_RIGHT), Key(1.35, REEL_FORWARD),
              Key(1.8, REEL_LEFT)],
    'launched': [Key(0, FLAIL_ONE), Key(0.35, FLAIL_TWO), Key(0.7, FLAIL_ONE)],
    'charge': [Key(0, POWER_LOW), Key(0.2, POWER_HIGH), Key(0.4, POWER_LOW)],
    'drink': [Key(0, GUARD), Key(0.22, DRINKING), Key(0.5, GULPING), Key(0.82, DRINKING), Key(1, GUARD)],
    'chase': [Key(0, CHASE_ONE), Key(0.25, CHASE_TWO), Key(0.5, CHASE_ONE)],
    'intro': [Key(0, RELAXED), Key(0.22, FISTS_APART), Key(0.36, FISTS_MET), Key(0.6, FISTS_MET), Key(1, GUARD)],
    'victory': [Key(0, GUARD), Key(0.3, GATHERING), Key(0.55, FIST_HIGH), Key(0.8, FIST_PUMPED), Key(1.05, FIST_HIGH)],
    'defeat': [Key(0, GUARD), Key(0.5, SAGGING), Key(1.2, BEATEN)],
    'throwOver': [Key(0, GUARD), Key(0.14, HEFTED), Key(0.26, HEFTED_BACK), Key(0.36, HURLED), Key(0.48, HURLED_THROUGH),
                  Key(0.66, GUARD)],
    'throwForward': [Key(0, GUARD), Key(0.18, PITCH_WIND), Key(0.3, PITCH_OUT), Key(0.42, PITCH_THROUGH), Key(0.6, GUARD)],
    'cast': [Key(0, GUARD), Key(0.24, GATHERED_WIDE), Key(0.36, THRUST), Key(0.56, THRUST), Key(0.72, GUARD)],
    'flex': [Key(0, GUARD), Key(0.12, FLEX_UP), Key(0.3, FLEX_SQUEEZED), Key(0.5, FLEX_UP)],
    'strum': [Key(0, STRUM_UP), Key(0.2, STRUM_DOWN), Key(0.4, STRUM_UP)],
    'grab': [Key(0, GUARD), Key(0.14, REACHING), Key(0.28, CLUTCHING), Key(0.5, CLUTCHING)],
    'held': [Key(0, CARRIED_ONE), Key(0.35, CARRIED_TWO), Key(0.7, CARRIED_ONE)],
    'slide': [Key(0, SLIDE_ONE), Key(0.25, SLIDE_TWO), Key(0.5, SLIDE_ONE)],
    'ride': [Key(0, RIDE_ONE), Key(0.3, RIDE_TWO), Key(0.6, RIDE_ONE)],
}
