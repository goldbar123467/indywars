"""Cutlet Club step vans and the Sugar Lap dessert truck, in metres."""

from math import cos, pi, sin, tau

INK, TIRE, DARK = "19233b", "141721", "293144"
GLASS, SKY, LIGHT = "#153850", "#45788d", "#81c7c9"
STEEL, SILVER, TRIM, WHITE = "#556579", "#b3c9d1", "#e0edf1", "fff3d4"
LIME, GOLD, RED, AMBER = "a0d751", "ffb428", "ef283c", "!ffad27"
PALETTES = {
    "meridian": ("ef3d18", "791935", "ffd238", "!fff39c"),
    "stadium": ("2344ac", "1a1c46", "fd612e", "!88faff"),
    "canal": ("24c6bb", "442363", "fa528d", "!ff98d5"),
}


def wheel(v, x, side, accent):
    # Stepped sidewall, white pinstripe, deep stamped rim, six lugs and ventilation.
    def ring(depth, radius, n=20):
        return [
            (x + radius * cos(i * tau / n), side * depth, 0.42 + radius * sin(i * tau / n))
            for i in range(n)
        ][::-side]

    for c, profile in [
        (TIRE, [(0.74, 0.366), (0.78, 0.42), (1.022, 0.42), (1.07, 0.376), (1.08, 0.29)]),
        (WHITE, [(1.08, 0.30), (1.082, 0.273)]),
        (TIRE, [(1.082, 0.273), (1.077, 0.238)]),
        (TRIM, [(1.077, 0.238), (1.103, 0.223), (1.103, 0.202), (1.066, 0.189)]),
        (STEEL, [(1.066, 0.189), (1.069, 0.128)]),
        (SILVER, [(1.069, 0.128), (1.107, 0.103), (1.11, 0.066)]),
        (accent, [(1.11, 0.066), (1.123, 0.056)]),
    ]:
        v.layer(c).loft([ring(d, r) for d, r in profile], c.lstrip("#"), caps=False)
    v.face(ring(0.74, 0.366)[::-1], TIRE)
    v.face(ring(1.124, 0.056, 12), accent)
    for i in range(6):
        a = tau * i / 6
        for dist, r, y, color in ((0.161, 0.028, 1.072, TIRE), (0.09, 0.012, 1.113, TRIM)):
            v.face(
                [
                    (
                        x + dist * cos(a) + r * cos(j * tau / 6),
                        side * y,
                        0.42 + dist * sin(a) + r * sin(j * tau / 6),
                    )
                    for j in range(6)
                ][::-side],
                color,
            )
    # The fender is open at the bottom, matching the cut-outs in the skirt.
    for i in range(10):
        a, b = pi * i / 10, pi * (i + 1) / 10
        profile = [
            (x + r * cos(t), 0.42 + r * sin(t))
            for r, t in ((0.458, a), (0.516, a), (0.516, b), (0.458, b))
        ]
        v.prism(profile, side * 1.044, 0.129, DARK)
        v.face([(u, side * 1.111, z) for u, z in profile][::-side], SILVER)
        v.face(
            [
                (x + 0.458 * cos(a), side * 1.039, 0.42 + 0.458 * sin(a)),
                (x + 0.458 * cos(a), side * 1.039, 0.903),
                (x + 0.458 * cos(b), side * 1.039, 0.903),
                (x + 0.458 * cos(b), side * 1.039, 0.42 + 0.458 * sin(b)),
            ][::-side],
            DARK,
        )


def chassis(v, base, shade, accent):
    # Wheels touch the street, chassis is recessed behind the wheel wells.
    v.box(0, 0, 0.597, 6.27, 1.47, 0.51, TIRE, 0.11)
    for x, w in ((-2.803, 0.694), (0, 3.087), (2.803, 0.694)):
        v.box(x, 0, 0.663, w, 2.078, 0.483, shade)
        v.box(x, 0, 0.494, w + 0.008, 2.094, 0.054, SILVER)
    for x in (-2, 2):
        for side in (-1, 1):
            wheel(v, x, side, accent)
            v.box(x - 0.469, 0.919 * side, 0.317, 0.038, 0.27, 0.33, TIRE)
    v.box(0, 0, 1.086, 6.30, 2.08, 0.37, base, 0.045)
    v.box(0, 0, 0.975, 6.315, 2.095, 0.063, accent, 0.035)
    v.box(0, 0, 1.034, 6.317, 2.097, 0.035, WHITE, 0.03)
    for end in (-1, 1):
        v.box(3.145 * end, 0, 0.543, 0.25, 2.194, 0.231, STEEL, 0.071)
        v.box(3.165 * end, 0, 0.609, 0.222, 2.16, 0.076, TRIM, 0.052)
        for y in (-0.872, 0.872):
            v.box(end * 3.28, y, 0.537, 0.047, 0.187, 0.16, INK, 0.02)

    # Folded step-van nose, split panoramic windshield and matched service doors.
    cab = [
        (1.176, 1.25),
        (3.147, 1.25),
        (3.128, 1.51),
        (2.816, 2.661),
        (2.67, 2.825),
        (2.522, 2.891),
        (1.176, 2.891),
    ]
    v.prism(cab, 0, 2.051, base)
    v.box(1.909, 0, 2.899, 1.555, 2.105, 0.13, WHITE, 0.064)
    v.box(1.94, 0, 2.957, 1.594, 2.146, 0.055, SILVER, 0.094)
    for s in (-1, 1):

        def side_panel(points, d, c, side=s):
            v.face([(x, side * d, z) for x, z in points][::-side], c)

        v.box(1.811, s * 1.042, 1.768, 1.092, 0.02, 1.725, shade)
        v.box(1.811, s * 1.055, 1.768, 1.045, 0.015, 1.676, base)
        v.box(1.811, s * 1.073, 1.284, 1.041, 0.021, 0.12, accent)
        v.box(1.51, s * 1.101, 1.421, 0.213, 0.077, 0.06, STEEL, 0.023)
        v.box(1.51, s * 1.138, 1.452, 0.232, 0.044, 0.031, TRIM)
        v.box(1.828, s * 1.074, 2.052, 0.927, 0.031, 0.911, INK, 0.014)
        v.box(1.828, s * 1.092, 2.069, 0.843, 0.028, 0.814, GLASS)
        side_panel([(1.408, 2.302), (2.248, 1.905), (2.248, 2.473), (1.408, 2.473)], 1.109, SKY)
        side_panel([(1.555, 2.465), (1.73, 2.465), (1.447, 2.12), (1.412, 2.255)], 1.112, LIGHT)
        side_panel([(2.387, 1.61), (3, 1.61), (2.751, 2.503), (2.387, 2.503)], 1.03, INK)
        side_panel([(2.433, 1.681), (2.922, 1.681), (2.71, 2.441), (2.433, 2.441)], 1.037, SKY)
        for z in (1.808, 2.17):
            v.tube((2.499, s * 1.04, z), (2.562, s * 1.285, z + 0.047), 0.021, STEEL)
        v.box(2.562, s * 1.302, 2.027, 0.119, 0.18, 0.39, INK, 0.034)
        v.box(2.495, s * 1.302, 2.027, 0.022, 0.152, 0.35, SILVER)
        v.box(1.132, s * 1.066, 0.388, 0.725, 0.239, 0.088, STEEL, 0.032)
        v.box(1.132, s * 1.066, 0.437, 0.722, 0.243, 0.024, TRIM, 0.029)
        for z in (1.52, 2.4):
            v.box(2.346, s * 1.071, z, 0.08, 0.041, 0.116, SILVER)
        for x in (-2.983, -1.26, 1.272, 2.922):
            v.box(x, s * 1.055, 0.617, 0.136, 0.03, 0.059, AMBER)
        for i in range(7):
            v.box(2.635 + i * 0.048, s * 1.044, 1.226, 0.022, 0.02, 0.246, shade)
        # Headlamps, amber corners, steel bezel.
        v.box(3.153, s * 0.757, 1.039, 0.061, 0.441, 0.498, INK, 0.022)
        for z in (0.94, 1.152):
            v.box(3.192, s * 0.757, z, 0.04, 0.362, 0.164, SILVER)
            v.box(3.219, s * 0.757, z, 0.019, 0.281, 0.125, "!ffedbc")
        v.box(3.19, s * 0.767, 1.37, 0.041, 0.275, 0.066, AMBER)
        for z in (0.935, 1.166, 1.395):
            v.box(-3.161, s * 0.876, z, 0.052, 0.177, 0.163, INK)
            v.box(-3.193, s * 0.876, z, 0.028, 0.141, 0.12, AMBER if z == 1.395 else "!ff3428")

    def windshield(y, z, d=0.012):
        return (3.128 - (z - 1.51) * 0.312 / 1.151 + d, y, z)

    for width, low, high, d, c in (
        (0.963, 1.556, 2.617, 0.009, INK),
        (0.909, 1.62, 2.548, 0.018, GLASS),
        (0.909, 2.031, 2.548, 0.023, SKY),
    ):
        v.face(
            [
                windshield(y, z, d)
                for y, z in ((-width, low), (width, low), (width, high), (-width, high))
            ],
            c,
        )
    for y in (-0.55, 0.33):
        v.face(
            [
                windshield(a, b, 0.027)
                for a, b in (
                    (y - 0.18, 2.048),
                    (y - 0.066, 2.048),
                    (y + 0.26, 2.524),
                    (y + 0.144, 2.524),
                )
            ],
            LIGHT,
        )
        v.tube(windshield(y + 0.246, 1.599, 0.048), windshield(y - 0.032, 1.786, 0.048), 0.016, STEEL)
        v.tube(windshield(y - 0.268, 1.726, 0.058), windshield(y + 0.262, 1.85, 0.058), 0.021, INK)
    v.tube(windshield(0, 1.565, 0.03), windshield(0, 2.596, 0.03), 0.032, INK)
    v.box(3.164, 0, 1.039, 0.059, 1.06, 0.638, SILVER)
    v.box(3.206, 0, 1.039, 0.045, 0.999, 0.563, INK)
    for j in range(7):
        v.box(3.235, 0, 0.818 + 0.072 * j, 0.03, 0.961, 0.026, SILVER)
    v.box(3.264, 0, 1.05, 0.041, 0.242, 0.121, accent, 0.016)
    for j in range(-2, 3):
        v.box(2.751, 0.434 * j, 2.828, 0.107, 0.159, 0.061, AMBER, 0.026)
    v.proxy.box(0, 0, 1.42, 6.33, 2.13, 2.84, "Rubber")


def kitchen(v, base, shade, accent, neon):
    v.box(-0.982, 0.378, 2.071, 4.336, 1.308, 1.631, base, 0.053)
    v.box(-2.503, -0.652, 2.071, 1.281, 0.767, 1.633, base, 0.024)
    v.box(1.048, -0.652, 2.071, 0.283, 0.767, 1.633, base, 0.024)
    v.box(-0.479, -0.65, 2.695, 2.779, 0.771, 0.437, base)
    v.box(-0.973, 0, 2.926, 4.395, 2.151, 0.128, WHITE, 0.063)
    v.box(-0.973, 0, 2.999, 4.418, 2.161, 0.049, SILVER, 0.073)
    # Commercial air handler with roof vent and a filter grille.
    v.box(-0.935, 0.383, 3.147, 1.957, 0.943, 0.25, STEEL, 0.061)
    v.box(-0.935, 0.383, 3.231, 1.941, 0.957, 0.148, SILVER, 0.039)
    for x in (-1.448, -0.415):
        v.turned(x, 0.383, [(3.306, 0.369), (3.326, 0.359)], INK, 16)
        for j in range(-4, 5):
            v.box(x, 0.383 + j * 0.07, 3.335, 2 * (0.125 - (0.07 * j) ** 2) ** 0.5, 0.025, 0.019, SILVER)
        v.box(x, 0.383, 3.347, 0.033, 0.711, 0.021, STEEL)
    v.turned(-2.662, 0.463, [(3.012, 0.2), (3.266, 0.2), (3.363, 0.319), (3.403, 0.231)], SILVER, 12)
    for s in (-1, 1):
        v.box(-0.986, s * 1.046, 2.828, 4.318, 0.044, 0.101, accent)
        for x in (-3.098, 1.135):
            v.box(x, s * 1.039, 2.054, 0.064, 0.076, 1.631, SILVER)
        for j in range(6):
            v.box(-2.91 + j * 0.785, s * 1.083, 2.933, 0.112, 0.024, 0.05, AMBER)
    # Roller door and lock hardware on the back.
    v.box(-3.152, 0, 1.851, 0.052, 1.475, 1.941, shade)
    v.box(-3.189, 0, 1.852, 0.031, 1.364, 1.83, base)
    v.box(-3.215, 0, 1.852, 0.024, 0.035, 1.874, SILVER)
    for s in (-1, 1):
        for z in (1.109, 1.821, 2.501):
            v.box(-3.22, 0.69 * s, z, 0.044, 0.192, 0.063, SILVER)
        v.box(-3.212, 0.346 * s, 2.244, 0.031, 0.532, 0.636, INK)
        v.box(-3.234, 0.346 * s, 2.244, 0.026, 0.473, 0.58, SKY)
        v.box(-3.241, 0.128 * s, 1.524, 0.088, 0.041, 0.226, TRIM)
    v.box(-3.164, 0, 2.919, 0.074, 0.599, 0.065, "!ff281e")

    # Stainless backsplash with tile joints, pass lamp and extractor hood.
    v.box(-0.478, -0.297, 1.869, 2.774, 0.058, 1.236, STEEL)
    for i in range(9):
        for j in range(3):
            v.panel(
                -1.687 + i * 0.306,
                -0.329,
                1.476 + j * 0.319,
                0.295,
                0.307,
                ("5d777e", "7f9696", "79969b")[(3 * i + j + i // 2) % 3],
            )
    v.box(-0.482, -0.538, 2.369, 2.767, 0.416, 0.212, DARK)
    v.box(-0.482, -0.762, 2.369, 2.762, 0.049, 0.184, SILVER)
    v.box(-0.479, -0.793, 2.317, 2.361, 0.019, 0.045, "!fff8bb")
    v.box(-0.479, -0.92, 1.241, 2.886, 0.648, 0.119, INK, 0.048)
    v.box(-0.479, -0.992, 1.309, 2.943, 0.883, 0.073, TRIM, 0.04)
    v.box(-0.479, -1.404, 1.258, 2.9, 0.051, 0.052, accent)
    v.proxy.box(-0.479, -1.241, 0.669, 2.92, 0.36, 1.338, "Rubber")
    for x in (-1.868, 0.918):
        v.box(x, -1.039, 1.879, 0.075, 0.079, 1.221, TRIM)
        v.box(x, -1.088, 1.879, 0.029, 0.034, 1.182, neon)
        v.tube((x, -1.067, 1.888), (x, -1.968, 2.393), 0.017, STEEL)
        v.tube((x, -1.067, 1.888), (x, -1.407, 2.078), 0.027, TRIM)
    v.box(-0.479, -1.068, 2.499, 2.93, 0.062, 0.043, neon)
    # Hinged, striped canopy with a scalloped valance and warm running lights.
    for i in range(13):
        a = -2.03 + i * 0.24
        b = a + 0.24
        color = accent if i % 2 == 0 else WHITE
        v.paint.loft(
            [
                [
                    (a, -1.069, 2.654 + h),
                    (a, -2.108, 2.386 + h),
                    (b, -2.108, 2.386 + h),
                    (b, -1.069, 2.654 + h),
                ]
                for h in (-0.019, 0)
            ],
            color,
        )
        v.prism(
            [
                (a, 2.284),
                (a + 0.036, 2.227),
                (a + 0.119, 2.21),
                (b - 0.036, 2.227),
                (b, 2.284),
                (b, 2.386),
                (a, 2.386),
            ],
            -2.108,
            0.027,
            color,
        )
        v.turned(a + 0.12, -2.086, [(2.179, 0.019), (2.208, 0.034), (2.235, 0.026)], "!fff2b4", 6)
    v.box(-0.47, -2.114, 2.387, 3.131, 0.045, 0.039, shade)
    v.box(-0.47, -2.141, 2.389, 3.099, 0.014, 0.017, neon)


def sandwich(v, x, y, z, scale):
    """A tenderloin wide enough to overhang both halves of the bun."""

    def layer(profile, color, n=12):
        v.turned(x, y, [(z + scale * h, scale * r) for h, r in profile], color, n)

    layer([(0, 0.295), (0.036, 0.336), (0.105, 0.321)], "e38a39")
    layer([(0.102, 0.327), (0.137, 0.374)], LIME)
    layer([(0.13, 0.562), (0.188, 0.594), (0.237, 0.544)], "b9511b", 16)
    layer([(0.198, 0.592), (0.25, 0.533)], "ffad33", 16)
    layer([(0.243, 0.322), (0.277, 0.303)], "fff0b0")
    for i in range(4):
        a = i * tau / 4 + 0.4
        v.turned(
            x + 0.295 * scale * cos(a),
            y + 0.295 * scale * sin(a),
            [(z + 0.245 * scale, 0.125 * scale), (z + 0.289 * scale, 0.117 * scale)],
            "78bb2a",
            8,
        )
    layer([(0.282, 0.343), (0.332, 0.352), (0.414, 0.289), (0.469, 0.15), (0.478, 0.064)], "ffb64f", 16)
    if scale > 0.5:
        for i in range(10):
            a = i * tau / 10
            v.box(
                x + 0.221 * cos(a) * scale,
                y + 0.221 * sin(a) * scale,
                z + 0.45 * scale,
                0.065 * scale,
                0.029 * scale,
                0.019 * scale,
                WHITE,
                angle=a + 0.31,
            )
        v.tube((x, y, z + 0.468 * scale), (x, y, z + 0.801 * scale), 0.012, "ecbe76")
        v.prism(
            [(x, z + 0.615 * scale), (x + 0.297 * scale, z + 0.718 * scale), (x, z + 0.808 * scale)],
            y,
            0.016,
            RED,
        )


def scoop(v, x, y, z, s):
    v.turned(x, y, [(z, 0.018 * s), (z + 0.517 * s, 0.23 * s), (z + 0.585 * s, 0.222 * s)], "fca14f", 12)
    for j in range(4):
        h = 0.192 + j * 0.113
        v.turned(
            x,
            y,
            [(z + h * s, (0.032 + 0.408 * h) * s), (z + (h + 0.022) * s, (0.035 + 0.408 * h) * s)],
            "af4d25",
            12,
        )
    for i, c in enumerate(("fff2b1", "ff7096", "fef4db")):
        a = z + (0.602 + 0.17 * i) * s
        r = (0.316 - 0.045 * i) * s
        v.turned(
            x,
            y,
            [(a - 0.104 * s, 0.76 * r), (a, r), (a + 0.111 * s, 0.94 * r), (a + 0.164 * s, 0.55 * r)],
            c,
            12,
        )
    v.turned(
        x, y, [(z + 1.081 * s, 0.067 * s), (z + 1.165 * s, 0.098 * s), (z + 1.24 * s, 0.056 * s)], RED, 8
    )
    if s > 0.4:
        v.tube((x, y, z + 1.226 * s), (x + 0.108, y, z + 1.367 * s), 0.016, "59bd47")
        for i in range(14):
            a = i * tau / 14
            v.box(
                x + 0.298 * s * cos(a),
                y + 0.298 * s * sin(a),
                z + 0.687 * s,
                0.044,
                0.019,
                0.068,
                (LIME, RED, "27bcd2", GOLD)[i % 4],
                angle=a,
            )


def marquee(v, dessert, base, shade, accent, neon):
    name = "SUGAR LAP" if dessert else "CUTLET CLUB"
    for x in (-2.676, -1.216, 0.698):
        v.box(x, -0.698, 3.16, 0.084, 0.118, 0.327, STEEL)
    v.box(-0.978, -0.706, 3.465, 4.263, 0.274, 0.689, shade, 0.074)
    v.box(-0.978, -0.841, 3.465, 4.153, 0.031, 0.611, accent)
    v.box(-0.978, -0.866, 3.465, 4.089, 0.026, 0.554, shade)
    for z in (3.184, 3.746):
        v.box(-0.978, -0.889, z, 4.114, 0.015, 0.021, neon)
    v.text(name, -0.474, -0.894, 3.437, 2.863, 0.342, base, slant=0.203, bold=0.026)
    v.text(name, -0.497, -0.907, 3.471, 2.863, 0.342, "!fff5ba", slant=0.203, bold=0.026)
    # Freestanding food sculpture on the roof, with a rim of marquee bulbs.
    x = -2.57
    v.tube((x, -0.645, 3.521), (x, -0.918, 3.521), 0.607, accent, 24)
    v.tube((x, -0.92, 3.521), (x, -0.946, 3.521), 0.531, INK, 24)
    for i in range(18):
        a = i * tau / 18
        u, h = x + 0.566 * cos(a), 3.521 + 0.566 * sin(a)
        v.tube((u, -0.919, h), (u, -0.945, h), 0.026, "!fff6bf", 6)
    if dessert:
        scoop(v, x, -1.122, 3.052, 0.883)
    else:
        sandwich(v, x, -1.124, 3.244, 1.034)
    # Driver side lettering and race number on the door.
    v.box(-1.015, 1.046, 2.036, 3.909, 0.034, 0.934, shade)
    v.text(name, -1.015, 1.068, 2.037, 3.513, 0.453, WHITE, 0.158, 0.021, pi)
    for i in range(3):
        v.box(-1.015, 1.076, 1.687 + i * 0.047, 3.549 - i * 0.197, 0.018, 0.021, accent)
    v.text("09" if dessert else "46", 1.81, -1.077, 1.102, 0.376, 0.183, WHITE, 0.15, 0.013)
    # Tiled checkered racing stripe along the rocker panel.
    for j in range(2):
        for i in range(22):
            v.panel(
                -1.256 + i * 0.119,
                -1.047,
                0.731 + j * 0.111,
                0.119,
                0.111,
                WHITE if (i + j) % 2 else INK,
            )


def menu(v, dessert, accent, neon):
    x = -2.494
    v.box(x, -1.086, 2.011, 1.007, 0.108, 1.295, accent, 0.017)
    v.box(x, -1.144, 2.011, 0.95, 0.037, 1.239, INK)
    v.text("SWEETS" if dessert else "LUNCH", x, -1.168, 2.442, 0.724, 0.127, neon, 0.12, 0.013)
    items = (
        (("CREAM PIE", "6"), ("CONE", "4"), ("SUNDAE", "7"), ("SHAKE", "5"))
        if dessert
        else (("TENDERLOIN", "9"), ("SLAW", "3"), ("FRIES", "4"), ("SODA", "2"))
    )
    for i, (item, price) in enumerate(items):
        h = 2.229 - i * 0.176
        w = min(len(item) * 0.068, 0.634)
        v.text(item, x - 0.391 + w / 2, -1.171, h, w, 0.078, WHITE)
        v.text(price, x + 0.337, -1.171, h, 0.065, 0.092, accent)
    for h in (2.32, 1.598):
        v.panel(x, -1.17, h, 0.827, 0.015, accent)
    v.text("OPEN", x, -1.17, 1.493, 0.471, 0.095, neon, 0.17, 0.017)
    for u in (-0.396, 0.396):
        for h in (1.45, 2.569):
            v.box(x + u, -1.17, h, 0.03, 0.012, 0.03, TRIM)


def counter(v, dessert, base, shade, accent):
    # Cooler with a molded lid, latches, drain tap and carry recess.
    v.box(-2.531, -1.512, 0.117, 0.807, 0.486, 0.229, INK, 0.041)
    v.box(-2.531, -1.512, 0.464, 0.882, 0.555, 0.477, accent, 0.057)
    v.box(-2.531, -1.512, 0.691, 0.925, 0.583, 0.103, WHITE, 0.052)
    v.box(-2.531, -1.792, 0.506, 0.316, 0.043, 0.079, shade, 0.015)
    v.box(-2.531, -1.823, 0.506, 0.225, 0.035, 0.038, WHITE)
    for x in (-2.845, -2.217):
        v.box(x, -1.821, 0.631, 0.047, 0.031, 0.116, STEEL)
    v.tube((-2.284, -1.75, 0.335), (-2.284, -1.856, 0.335), 0.039, SILVER)
    v.text("ICE", -2.531, -1.797, 0.349, 0.285, 0.107, INK, bold=0.017)
    v.proxy.box(-2.531, -1.512, 0.372, 0.916, 0.575, 0.744, "Rubber")
    # POS reader, stack of paper cups, drink straws and squeeze bottles.
    v.box(0.641, -1.187, 1.371, 0.244, 0.216, 0.049, DARK, 0.026)
    v.box(0.641, -1.158, 1.479, 0.066, 0.065, 0.207, STEEL)
    v.box(0.641, -1.149, 1.57, 0.291, 0.061, 0.221, INK, 0.023)
    v.panel(0.641, -1.184, 1.579, 0.254, 0.161, "!67dbc7")
    for j in range(3):
        v.panel(0.595, -1.19, 1.621 - j * 0.04, 0.123 - j * 0.019, 0.016, INK)
    for i, color in enumerate((RED, GOLD, WHITE)):
        x = -1.672 + i * 0.137
        v.turned(x, -1.215, [(1.342, 0.047), (1.54, 0.053), (1.574, 0.033)], color, 8)
        v.turned(x, -1.215, [(1.572, 0.034), (1.602, 0.034), (1.658, 0.009)], RED, 8)
    for i in range(6):
        z = 1.34 + i * 0.026
        v.turned(
            0.286,
            -1.177,
            [(z, 0.045), (z + 0.165, 0.07), (z + 0.174, 0.073)],
            WHITE if i % 2 else base,
            10,
        )
    for i in range(5):
        v.tube(
            (0.286, -1.177, 1.631), (0.242 + i * 0.023, -1.182, 1.743 + (i % 2) * 0.03), 0.005, RED, 5
        )
    # Two separate kitchen builds share the opening.
    if dessert:
        v.box(-1.171, -0.63, 1.749, 0.831, 0.512, 0.801, SILVER, 0.035)
        v.box(-1.171, -0.9, 1.758, 0.762, 0.038, 0.694, shade)
        for i in range(3):
            x = -1.402 + i * 0.225
            v.box(x, -0.992, 1.85, 0.104, 0.192, 0.128, STEEL)
            v.tube((x, -1.056, 1.834), (x, -1.109, 2.038), 0.019, (accent, WHITE, GOLD)[i])
            v.turned(x, -1.032, [(1.719, 0.021), (1.788, 0.048)], TRIM, 8)
        for i in range(2):
            x = -1.095 + i * 0.295
            v.turned(x, -1.214, [(1.34, 0.084), (1.446, 0.058)], accent, 8)
            scoop(v, x, -1.214, 1.393, 0.276)
        v.turned(-0.313, -1.124, [(1.346, 0.081), (1.438, 0.052), (1.463, 0.215)], TRIM, 14)
        v.turned(-0.313, -1.124, [(1.465, 0.181), (1.518, 0.197)], "b56935", 14)
        v.turned(-0.313, -1.124, [(1.518, 0.178), (1.528, 0.158)], "f9d991", 14)
        for i in range(8):
            a = tau * i / 8
            v.turned(
                -0.313 + 0.131 * cos(a),
                -1.124 + 0.131 * sin(a),
                [(1.528, 0.033), (1.549, 0.028), (1.563, 0.011)],
                WHITE,
                6,
            )
    else:
        v.box(-0.603, -0.642, 1.453, 1.862, 0.524, 0.212, STEEL, 0.049)
        v.box(-0.603, -0.642, 1.571, 1.892, 0.535, 0.071, TIRE, 0.028)
        v.box(-0.603, -0.909, 1.453, 1.83, 0.043, 0.141, SILVER)
        for i in range(6):
            x = -1.288 + i * 0.268
            v.tube((x, -0.926, 1.458), (x, -0.978, 1.458), 0.043, INK, 8)
            v.box(x, -0.981, 1.475, 0.01, 0.006, 0.026, RED)
        for i in range(4):
            x = -1.21 + i * 0.362
            v.turned(x, -0.615, [(1.607, 0.144), (1.645, 0.143)], "dc7133", 10)
            for j in range(3):
                v.box(x - 0.06 + j * 0.06, -0.615, 1.647, 0.012, 0.19, 0.007, "7e3225")
        v.tube((0.096, -0.614, 1.614), (0.447, -0.949, 1.766), 0.022, INK)
        v.box(0.102, -0.621, 1.62, 0.171, 0.129, 0.018, SILVER, angle=-0.73)
        for x in (-0.911, -0.435):
            v.box(x, -1.194, 1.359, 0.396, 0.344, 0.024, RED, 0.051)
            v.box(x, -1.194, 1.376, 0.367, 0.322, 0.012, WHITE, 0.042)
            sandwich(v, x, -1.194, 1.383, 0.293)


def build(v, key: str):
    base, shade, accent, neon = PALETTES[key]
    dessert = key == "canal"
    chassis(v, base, shade, accent)
    kitchen(v, base, shade, accent, neon)
    marquee(v, dessert, base, shade, accent, neon)
    menu(v, dessert, accent, neon)
    counter(v, dessert, base, shade, accent)
