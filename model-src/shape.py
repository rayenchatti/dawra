"""Numbers shared by the bread texture and the Blender model. 1 unit is about 10 cm."""
TURNS = 1.66          # how many times the bread goes round
LENGTH = 1.75         # length of the roll
RADIUS = 0.255        # outside radius
OUTER = 1.12          # turns that are seen from outside
OUTER_U = 0.80        # share of the picture given to them
ARC = 2 * 3.14159265 * RADIUS   # one turn, in units
SHEET = 1200 / 1280   # share of the picture height used by the sheet, the rest is the cut edge


def turn_to_u(t):
    return t / OUTER * OUTER_U if t <= OUTER else OUTER_U + (t - OUTER) / (TURNS - OUTER) * (1 - OUTER_U)
