"""In-place animation clips. Distance and heading belong to the game controller."""
from math import cos, pi, radians, sin, tau

import bpy

# Durations in frames at 24 fps, all sampled with endpoints.
CLIPS = {
    "idle": 60, "walk": 24, "jog": 18, "sprint": 15,
    "jump_start": 6, "jump": 12, "land": 9, "fall": 18, "turn": 12,
    "enter_L": 24, "exit_L": 24, "enter_R": 24, "exit_R": 24, "drive": 30,
    "punch": 18, "aim": 27, "shoot": 9, "hit": 12, "knockdown": 18, "get_up": 27,
    "cower": 27, "flee": 15, "wave": 33, "phone": 54, "talk": 45, "dance": 30,
    "swim": 30, "vault": 18,
}


def pose(clip: str, t: float):
    a = tau*t
    cycle, bounce, arc = sin(a), sin(a)**2, sin(pi*t)
    hip_x = hip_y = hip_z = 0
    height = -.006 + .006*cycle
    shift = 0
    angles = {"spine": (-2+cycle, 0, 0), "head": (1-cycle, 4*cycle, 0)}
    for s, h in ((-1, "L"), (1, "R")):
        arm, elbow, spread = -6, 11+2*cycle, 5
        leg, shin, foot = 4, -8, 4
        twist = 0
        if clip in ("walk", "jog", "sprint", "flee"):
            speed = 0 if clip == "walk" else 1 if clip == "jog" else 2
            lift = max(0, s*cos(a))
            leg = 6+speed*6+s*cycle*(23+speed*12) + 16*lift
            shin = -10 - lift*(39+speed*18)
            foot = -(leg+shin)*.65
            arm = -6 - 10*speed - s*cycle*(21+speed*14)
            elbow = (21, 69, 84)[speed]+7*s*cycle
            spread = 15 if clip == "flee" else 6
            height = -.023-.057*bounce + speed*(.044-.033*bounce)
            hip_y = 7*cycle
            angles["spine"] = (-7-5*speed, -14*cycle, 0)
            angles["head"] = (5+4*speed, 7*cycle, 0)
        elif clip == "swim":
            hip_x, hip_y = -69, 17*cycle
            arm, elbow, spread = 101+67*s*cycle, 18+31*(1-s*cos(a)), 21+16*s*cos(a)
            leg, shin, foot = 3+16*s*cycle, -12-9*s*cos(a), -28
            angles["head"] = (39, -13*cycle, 0)
            angles["spine"] = (9, -11*cycle, 0)
        elif clip == "vault":
            hip_y = 33*arc
            leg, shin, foot = (83-27*s)*arc, (-95+29*s)*arc, -19*arc
            arm, elbow, spread = (79+13*s)*arc, 11+11*s*cycle, 8+18*arc
            angles["spine"] = (-38*arc, 16*arc, 14*arc)
            angles["head"] = (21*arc, 0, 0)
        elif clip in ("jump_start", "land"):
            q = t if clip == "jump_start" else 1-t
            leg, shin, foot = 34*q, -71*q, 37*q
            height = -.157*q
            angles["spine"] = (-22*q, 0, 0)
            arm, spread = -42*q, 19*q
        elif clip in ("jump", "fall"):
            high = clip == "jump"
            arm, spread, elbow = 21+38*s, (32 if high else 67)+13*cycle, 18
            leg = (61 if s < 0 else -6) if high else 12+s*cycle*18
            shin, foot = -55+6*cycle, -18
            angles["spine"] = (-11, 0, 0)
        elif clip == "turn":
            hip_y = 19*arc
            leg, shin = 14+13*s*cycle, -24-21*s*cycle
            arm = -17*s*cycle
            angles["head"] = (1, 21*arc, 0)
        elif clip.startswith(("enter_", "exit_")) or clip == "drive":
            q = 1 if clip == "drive" else t if clip.startswith("enter") else 1-t
            side = -1 if clip.endswith("_L") else 1
            transition = 0 if clip == "drive" else sin(pi*q)
            leg, shin, foot = 91*q, -66*q, -18*q
            angles["spine"] = (-29*transition+9*q, side*31*transition, 0)
            arm, elbow = 48*q + 36*transition, 47*q + 12
            spread = 12*transition+2
            height = -.17*transition
        elif clip in ("punch", "aim", "shoot", "hit"):
            reach = sin(pi*(t if s<0 else 1-t)*2)**2 if (s*cycle < 0) else 0
            kick = arc if clip in ("shoot", "hit") else 0
            if clip == "punch":
                arm, elbow = 32+63*reach, 83-79*reach
                angles["spine"] = (-12, 17*cycle, 0)
            elif clip == "hit":
                arm, spread = 8-43*kick, 8+25*kick
                angles["spine"] = (32*kick, 9*kick, 0)
            else:
                arm, elbow, spread = 76+14*kick, 18+12*kick, 1
                twist = s*13
                angles["spine"] = (-6, 0, 0)
            leg, shin = 17+10*s, -23
            height = -.032
        elif clip in ("knockdown", "get_up"):
            q = t if clip == "knockdown" else 1-t
            hip_x = 87*q
            height = -.827*q
            leg, shin = 24*arc, -57*arc
            angles["spine"] = (-39*arc, 0, 0)
            arm, spread = 39*arc, 51*q
        elif clip == "cower":
            height = -.43+.016*cycle
            leg, shin, foot = 61, -116, 55
            arm, elbow = 61, 97
            angles["spine"] = (-36, 0, 0)
            angles["head"] = (-14, 0, 0)
        elif clip == "wave" and s>0:
            arm, spread, elbow = 135+9*cycle, 27+18*sin(3*a), 39
        elif clip == "phone" and s<0:
            arm, spread, elbow = 42, 1, 135
            angles["head"] = (-4+2*cycle, 0, 12)
        elif clip == "talk":
            arm, elbow, spread = 14+9*cycle*s, 48+21*cos(2*a)*s, 11
            angles["head"] = (-4+4*sin(2*a), cycle*12, 0)
        elif clip == "dance":
            shift = .079*cycle
            height = -.067+.048*cos(2*a)
            hip_z, hip_y = 8*cycle, -16*cycle
            leg, shin, foot = 24+16*s*cycle, -42-22*cycle*s, 23
            arm, elbow, spread = 51+42*s*cycle, 61+29*cycle, 35+12*cycle
            angles["spine"] = (-14, 26*cycle, -18*cycle)
        angles["arm_"+h] = (arm, twist, spread*s)
        angles["forearm_"+h] = (elbow, 0, 0)
        angles["leg_"+h] = (leg, 0, 0)
        angles["shin_"+h] = (shin, 0, 0)
        angles["shoe_"+h] = (foot, 0, 0)
    angles["hips"] = (hip_x, hip_y, hip_z)
    angles["jaw"] = (-4*abs(sin(3.5*a)) if clip == "talk" else 0, 0, 0)
    return (shift, height, 0), angles


def animate(rig):
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_start, scene.frame_end = 0, max(CLIPS.values())
    data = rig.animation_data_create()
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
    for clip, duration in CLIPS.items():
        action = bpy.data.actions.new(clip)
        action.use_fake_user = True
        data.action = action
        for frame in range(0, duration+1, 3):
            location, angles = pose(clip, frame/duration)
            hips = rig.pose.bones["hips"]
            hips.location = location
            hips.keyframe_insert(data_path="location", frame=frame)
            for bone, rotation in angles.items():
                pb = rig.pose.bones[bone]
                pb.rotation_euler = tuple(map(radians, rotation))
                pb.keyframe_insert(data_path="rotation_euler", frame=frame)
    data.action = bpy.data.actions["idle"]
    scene.frame_set(0)
