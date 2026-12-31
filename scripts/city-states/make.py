#!/usr/bin/env python3
"""FR-1722 to FR-1724: the City's working and idle pictures, made from the development set's own patches.

For each mill and workshop at each size it writes, in the patch's own box and transparent elsewhere:
  public/assets/city-states/<site>-l<level>-idle.webp  what an idle site hides: finished goods gone from the yard, fires out
  public/assets/city-states/<site>-l<level>-lit.webp   what a working site adds: its windows and open bays lit
and puff.webp, one puff of the chimneys' smoke. The patches themselves are never changed.

Run: python3 scripts/city-states/make.py   (needs opencv-python-headless and numpy)

Coordinates below are in the patch's px times 3 (they were read off sheets drawn at three times the size).
"""
import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SET = ROOT / "public/assets/city-development"
OUT = ROOT / "public/assets/city-states"
S = 3

# Finished goods standing on the open yard, taken away when idle (raw materials and tools stay)
GOODS = {
    "lumber-mill": {
        1: [[(545, 520), (690, 470), (758, 488), (758, 550), (605, 615), (545, 600)]],
        2: [[(530, 530), (665, 475), (725, 495), (725, 548), (605, 612), (530, 598)]],
        3: [[(565, 535), (690, 480), (690, 465), (765, 448), (842, 478), (842, 548), (750, 580), (665, 622), (565, 595)]],
        4: [[(490, 500), (513, 474), (640, 422), (672, 418), (672, 380), (722, 373), (726, 325), (802, 325), (836, 368), (836, 440),
             (790, 474), (840, 488), (840, 568), (700, 634), (600, 596), (585, 576), (490, 550)]],
    },
    "steel-mill": {
        2: [[(592, 570), (725, 528), (780, 560), (776, 615), (650, 645), (592, 620)]],
        3: [[(650, 585), (790, 553), (840, 585), (840, 626), (700, 660), (645, 630)]],
        4: [[(642, 560), (805, 515), (862, 555), (862, 620), (700, 656), (642, 620)]],
    },
    "refinery": {
        1: [[(544, 530), (590, 516), (636, 530), (636, 626), (590, 634), (520, 626), (520, 588), (544, 582)]],
        2: [[(523, 550), (560, 540), (602, 552), (604, 630), (560, 640), (500, 628), (495, 605), (523, 592)]],
        3: [[(536, 548), (610, 536), (670, 550), (670, 634), (560, 642), (500, 628), (500, 600), (536, 588)]],
        4: [[(538, 505), (795, 484), (800, 597), (560, 616), (485, 602), (485, 572), (538, 558)]],
    },
    "furniture-factory": {
        1: [[(1003, 328), (1128, 315), (1140, 428), (1000, 436), (968, 418), (968, 395), (1002, 385)]],
        2: [[(885, 455), (916, 376), (965, 376), (995, 440), (994, 478), (930, 482), (885, 472)],
            [(1080, 430), (1240, 386), (1298, 430), (1294, 458), (1180, 484), (1080, 468)]],
        3: [[(752, 442), (784, 408), (790, 394), (895, 375), (950, 394), (958, 404), (960, 470), (850, 482), (752, 455)],
            [(1030, 455), (1046, 398), (1170, 393), (1178, 460), (1145, 463), (1140, 476), (1060, 477), (1030, 468)],
            [(1240, 430), (1290, 393), (1485, 360), (1550, 395), (1544, 468), (1370, 502), (1240, 458)]],
        4: [[(612, 440), (648, 408), (652, 395), (758, 375), (806, 394), (826, 406), (824, 458), (712, 480), (612, 450)],
            [(885, 455), (908, 380), (1095, 374), (1128, 440), (1124, 478), (930, 482), (885, 472)],
            [(1115, 455), (1165, 393), (1370, 358), (1442, 390), (1434, 464), (1240, 500), (1115, 474)]],
    },
    "metal-works": {
        1: [[(280, 435), (296, 412), (420, 382), (447, 400), (442, 432), (320, 474), (280, 462)]],
        2: [[(280, 440), (294, 412), (420, 370), (442, 390), (438, 403), (495, 396), (508, 425), (498, 448), (410, 486), (385, 474), (310, 470), (280, 458)]],
        3: [[(280, 445), (296, 408), (435, 358), (455, 385), (453, 398), (528, 390), (545, 425), (536, 456), (415, 506), (390, 479), (310, 464), (280, 460)]],
        4: [[(214, 425), (218, 383), (300, 358), (340, 340), (372, 332), (388, 338), (430, 363), (505, 401), (560, 430), (580, 474), (420, 534), (365, 504), (310, 486), (265, 454), (220, 444)]],
    },
    "clothing-factory": {
        1: [[(588, 248), (702, 248), (704, 392), (718, 405), (714, 428), (656, 424), (650, 406), (628, 396), (600, 403), (588, 402)]],
        2: [[(545, 308), (670, 304), (682, 462), (640, 474), (629, 470), (627, 461), (592, 438), (569, 425), (558, 422), (525, 427), (525, 405), (545, 400)]],
        3: [[(609, 272), (738, 270), (740, 440), (746, 464), (695, 472), (668, 470), (663, 449), (637, 435), (607, 420), (605, 410), (605, 272)]],
    },
    # The drying racks go with their cloth: nothing is left hanging in an idle yard
    "textile-mill": {
        1: [[(455, 625), (480, 600), (502, 526), (530, 518), (640, 500), (690, 505), (700, 540), (712, 665), (690, 685), (600, 690), (540, 695), (455, 668)]],
        2: [[(385, 650), (415, 560), (438, 545), (570, 536), (595, 530), (612, 545), (640, 640), (665, 638), (777, 612), (802, 638), (798, 682),
             (690, 710), (640, 706), (610, 712), (500, 717), (465, 724), (385, 692)]],
        3: [[(343, 498), (690, 496), (688, 524), (712, 632), (849, 602), (872, 658), (850, 684), (736, 706), (690, 722), (600, 718), (480, 724), (440, 730),
             (395, 717), (379, 650), (368, 640), (364, 588), (358, 585), (345, 522)]],
        4: [[(243, 500), (720, 498), (720, 522), (712, 526), (735, 610), (735, 530), (790, 519), (890, 513), (905, 530), (905, 555), (932, 570), (932, 600),
             (964, 620), (966, 670), (930, 684), (800, 702), (752, 700), (735, 708), (705, 710), (480, 724), (350, 724), (312, 724), (293, 702), (290, 655), (272, 640),
             (271, 588), (262, 570), (258, 525), (243, 522)]],
    },
}
# The foot of the mill's front wall behind those racks: rows (y0, y1), where it ends (x), and a bare stretch of it to lay there (x0, x1)
PLINTH = {3: (496, 522, 688, (222, 336)), 4: (498, 523, 872, (768, 840))}

# How far from the patch's usual paving a colour still counts as paving (42): wider where it lies in soft shade, narrower
# where cream stone and crates stand beside it (0: the usual paving alone tells it)
SHADED = {"furniture-factory": 75, "metal-works": 75, "clothing-factory": 0}

# The furniture shed's shade on the ground: from full (y) to none (y), left of (x)
EAVES = {2: (376, 402, 1000), 3: (374, 418, 965), 4: (374, 412, 830)}

# The steel mill's molten metal: the pots' (centre, radii), the pouring streams, and the furnace's glow
POTS = {
    1: [((591, 455), (47, 16))],
    2: [((449, 438), (49, 17))],
    3: [((489, 437), (49, 17)), ((618, 467), (52, 18))],
    4: [((472, 437), (49, 17)), ((601, 467), (51, 18))],
}
STREAMS = {
    1: [[(512, 392), (520, 384), (562, 410), (588, 455), (562, 455), (535, 418)]],
    2: [[(354, 372), (366, 362), (428, 400), (446, 440), (424, 440), (410, 412)]],
    3: [[(394, 371), (406, 361), (468, 399), (486, 439), (464, 439), (450, 411)], [(596, 435), (614, 435), (628, 458), (604, 458)]],
    4: [[(377, 371), (389, 361), (451, 399), (469, 439), (447, 439), (433, 411)], [(566, 425), (588, 425), (612, 458), (588, 458)]],
}
FIRES = {
    1: [[(410, 415), (408, 370), (425, 338), (450, 328), (476, 338), (490, 370), (490, 415), (450, 422)]],
    2: [[(345, 420), (345, 365), (380, 335), (430, 345), (440, 420)]],
    3: [[(405, 420), (410, 360), (440, 335), (480, 345), (498, 420)]],
    4: [[(385, 420), (390, 360), (420, 335), (460, 345), (478, 420)]],
}

# The windows: where the pane shapes `window_shapes` finds begin (left, top)
WINDOWS = {
    "steel-mill": {
        1: [(333, 330), (615, 333)],
        2: [(588, 336)],
        3: [(573, 261), (615, 273), (651, 288), (237, 294), (594, 327), (231, 342), (636, 345)],
        4: [(537, 258), (573, 273), (612, 288), (753, 318), (66, 336), (123, 366), (213, 354), (174, 366), (645, 366), (702, 417)],
    },
    "textile-mill": {
        1: [(390, 393)],
        2: [(318, 399), (465, 399)],
        3: [(699, 375), (234, 402), (345, 402)],
        4: [(141, 402), (249, 402), (621, 402), (750, 402)],
    },
    "refinery": {
        1: [(321, 354), (276, 408), (504, 411), (462, 423), (321, 432), (369, 456), (456, 486)],
        2: [(291, 360), (240, 411), (432, 432), (288, 438), (336, 462), (429, 495)],
        3: [(300, 366), (249, 417), (480, 426), (294, 444), (345, 468), (432, 498)],
        4: [(228, 366), (177, 417), (408, 429), (225, 441), (273, 465), (360, 498)],
    },
    "furniture-factory": {
        1: [(669, 192), (651, 264)],
        2: [(603, 180), (567, 252), (633, 273)],
        3: [(1350, 198), (1272, 207), (1191, 219), (537, 267), (600, 288)],
        4: [(882, 105), (1302, 186), (432, 195), (1215, 195), (1407, 204), (1134, 207), (1053, 219), (1452, 225), (399, 267), (462, 288)],
    },
    "metal-works": {
        1: [(237, 198), (291, 222), (348, 249), (471, 261)],
        2: [(174, 204), (375, 210), (429, 234), (480, 255), (594, 264)],
        3: [(345, 180), (189, 192), (378, 198), (426, 216), (471, 240), (519, 258), (570, 282), (744, 282), (672, 294)],
        4: [(243, 174), (288, 177), (126, 186), (321, 192), (156, 201), (369, 210), (726, 213), (414, 231), (459, 252), (786, 264), (504, 273), (714, 279), (639, 291), (549, 294)],
    },
    "clothing-factory": {
        1: [(225, 246), (204, 291), (483, 300), (246, 312), (312, 324)],
        2: [(387, 153), (252, 213), (375, 216), (456, 216), (300, 225), (456, 330), (303, 345)],
        3: [(411, 147), (546, 204), (396, 210), (483, 210), (309, 228), (243, 234), (546, 321), (486, 330), (309, 348), (246, 354)],
        4: [(348, 144), (81, 195), (477, 201), (417, 207), (333, 210), (102, 213), (120, 228), (243, 228), (180, 234), (78, 306), (477, 321), (102, 324), (420, 330), (120, 345), (243, 348), (180, 357)],
    },
    "power-plant": {
        1: [(174, 261), (153, 312), (372, 312), (198, 330), (288, 330)],
        2: [(165, 210), (132, 273), (369, 288), (192, 297), (288, 306)],
        3: [(585, 246), (186, 261), (432, 282), (249, 291), (351, 300)],
        4: [(165, 192), (129, 258), (195, 285), (294, 297)],
    },
    "farm": {
        4: [(453, 267), (150, 363), (204, 387), (882, 402), (264, 411), (810, 411), (732, 417)],
    },
}

# Windows the search misses (their walls are partly covered): boxes (x0, y0, x1, y1)
MORE_WINDOWS = {
    ("power-plant", 4): [(378, 279, 423, 390)],
    ("steel-mill", 1): [(556, 340, 592, 414)],
    ("steel-mill", 2): [(534, 336, 561, 412)],
    ("steel-mill", 3): [(700, 274, 722, 314), (700, 342, 724, 398)],
    ("textile-mill", 3): [(461, 404, 541, 491), (581, 404, 658, 491)],
    ("textile-mill", 4): [(368, 404, 448, 495), (492, 404, 575, 495)],
}

# Open bays that a lamp lights while working: outlines under the eaves
BAYS = {
    "lumber-mill": {
        1: [(285, 290), (345, 215), (430, 300), (555, 262), (555, 330), (440, 370), (285, 385)],
        2: [(205, 235), (300, 200), (435, 285), (555, 248), (552, 300), (430, 330), (300, 300), (210, 300)],
        3: [(225, 235), (315, 200), (440, 285), (625, 232), (625, 285), (440, 330), (225, 290)],
        4: [(140, 235), (235, 200), (355, 285), (735, 180), (735, 225), (355, 335), (140, 290)],
    },
    "furniture-factory": {
        1: [(760, 262), (980, 215), (980, 350), (760, 372)],
        2: [(722, 262), (1205, 230), (1205, 370), (722, 390)],
        3: [(690, 275), (1110, 232), (1110, 360), (690, 385)],
        4: [(550, 270), (972, 228), (972, 355), (550, 385)],
    },
}


def load(site, level):
    im = cv2.imread(str(SET / f"overlays/{site}-l{level}.png"), cv2.IMREAD_UNCHANGED)
    return im[:, :, :3].astype(np.float32), im[:, :, 3]


def fill(shape, polys, feather=0.8):
    """The outlines (3x px) as a soft mask, 0 to 1."""
    h, w = shape[:2]
    big = np.zeros((h * S, w * S), np.uint8)
    for poly in polys:
        cv2.fillPoly(big, [np.array(poly, np.int32)], 255)
    m = cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), feather) if feather else m


def mix(a, b, m):
    return a * (1 - m[..., None]) + b * m[..., None]


def ground(im, alpha, box, hole, near):
    """The yard's bare ground for `hole`: the base's paving, its colour matched to the patch's own ground around the hole."""
    base = cv2.imread(str(SET / "base.png")).astype(np.float32)
    x, y = box["x"], box["y"]
    h, w = im.shape[:2]
    base = base[y : y + h, x : x + w]
    b, g, r = cv2.split(im)
    away = cv2.dilate((hole > 0.02).astype(np.uint8), np.ones((5, 5), np.uint8)) == 0
    paving = (alpha > 250) & away & (r > 170) & (r - b > 25) & (r - b < 105) & (g > 125)
    diff = im - base
    usual = np.median(diff[paving], axis=0)
    # Only the bare, sunlit paving tells the colour: no shadow, wall or kerb
    paving &= np.abs(diff - usual).sum(2) < near
    k = paving.astype(np.float32)
    num, den = np.broadcast_to(usual, im.shape) * 0.004, np.full((h, w), 0.004, np.float32)
    for sigma, weight in ((9, 1.0), (24, 0.1)) if near else ():
        num = num + cv2.GaussianBlur((diff * k[..., None]).astype(np.float32), (0, 0), sigma) * weight
        den = den + cv2.GaussianBlur(k, (0, 0), sigma) * weight
    # The base's paving is drawn a little sharper than the patches': its joints are softened to match theirs
    fine = lambda p: p - cv2.GaussianBlur(p, (0, 0), 4)
    sure = cv2.erode(paving.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    sharp = float(np.clip(fine(im)[sure].std() / max(fine(base)[sure].std(), 1e-3), 0.3, 1)) if sure.any() else 0.6
    flat = cv2.GaussianBlur(base, (0, 0), 4) + fine(base) * sharp * 0.6
    return np.clip(flat + num / den[..., None], 0, 255)


def idle(site, level, box):
    im, alpha = load(site, level)
    out = im.copy()
    polys = GOODS.get(site, {}).get(level, [])
    if polys:
        hole = fill(im.shape, polys)
        # Before the open sheds and the long machine shop the paving lies in soft shade, which counts as its colour
        bare = ground(im, alpha, box, hole, SHADED.get(site, 42))
        if site == "furniture-factory" and level in EAVES:
            # Behind these goods lies the open shed's floor, in the shade of its roof
            top, foot, right = (v / S for v in EAVES[level])
            shade = 0.8 + 0.2 * np.clip((np.arange(im.shape[0]) - top) / (foot - top), 0, 1)
            bare[:, : int(right)] *= shade[:, None, None]
        if site == "textile-mill" and level in PLINTH:
            y0, y1, end, (x0, x1) = PLINTH[level]
            y0, y1, end, x0, x1 = (round(v / S) for v in (y0, y1, end, x0, x1))
            strip = im[y0:y1, x0:x1]
            wide = np.concatenate([strip, strip[:, ::-1]] * (im.shape[1] // strip.shape[1] + 1), 1)
            bare[y0:y1, :end] = wide[:, :end]
        out = mix(out, bare, hole)
        if site == "textile-mill" and level == 4:
            # The rack's knots stood out over the wall above its foot
            knots = np.zeros(im.shape[:2], np.uint8)
            knots[162:167, 81:241] = 1
            out = cv2.inpaint(out.round().astype(np.uint8), knots, 3, cv2.INPAINT_TELEA).astype(np.float32)
    if site == "steel-mill":
        for stream in STREAMS[level]:
            hot = (fill(im.shape, [stream], 0) > 0.3).astype(np.uint8)
            out = cv2.inpaint(out.round().astype(np.uint8), hot, 4, cv2.INPAINT_TELEA).astype(np.float32)
        if level == 1:
            # Where the stream crossed the wall's foot: the wall and paving a little to its right, laid over it
            m = fill(im.shape, [[(538, 408), (562, 402), (594, 452), (560, 456), (540, 442)]])
            out = mix(out, np.roll(im, (2, -15), (0, 1)), m)
        for arch in FIRES[level]:
            m = fill(im.shape, [arch], 2.5 if level > 1 else 1.2)
            grey = out.mean(2, keepdims=True)
            cold = (out * 0.35 + grey * 0.65) * 0.42 + (12, 12, 16) if level > 1 else grey * 0.1 + (30, 34, 42)
            out = mix(out, np.clip(cold, 0, 255), m * 0.92)
        h, w = im.shape[:2]
        for (cx, cy), (rx, ry) in POTS[level]:
            z = 8
            big = np.zeros((h * z, w * z), np.uint8)
            cv2.ellipse(big, (int(cx / S * z), int(cy / S * z)), (int(rx / S * z), int(ry / S * z)), 0, 0, 360, 255, -1)
            m = cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
            yy = np.clip((np.arange(h) - (cy - ry) / S) / (2 * ry / S), 0, 1)[:, None, None]
            iron = np.array((44, 40, 42), np.float32) + yy * np.array((34, 32, 34), np.float32)
            out = mix(out, np.broadcast_to(iron, out.shape), m)
    return out, im, alpha


def window_shapes(im, alpha, textile):
    c = im.astype(int)
    b, r = c[:, :, 0], c[:, :, 2]
    m = ((r - b < 42) & (c.max(2) < 150) & (alpha > 200)).astype(np.uint8)
    if not textile:
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    return cv2.connectedComponentsWithStats(m, connectivity=4)


def hull(shape):
    """A window's whole opening: the outline round the glass found in it, soft at its edge."""
    h, w = shape.shape
    ys, xs = np.nonzero(shape)
    corners = np.concatenate([np.stack([xs + dx, ys + dy], 1) for dx in (0, 1) for dy in (0, 1)]).astype(np.int32)
    big = np.zeros((h * 8, w * 8), np.uint8)
    cv2.fillConvexPoly(big, cv2.convexHull(corners * 8), 255)
    return cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def lit(site, level):
    im, alpha = load(site, level)
    n, lab, st, _ = window_shapes(im, alpha, site == "textile-mill")
    panes = np.zeros(im.shape[:2], np.float32)
    for x, y in WINDOWS.get(site, {}).get(level, []):
        found = [k for k in range(1, n) if (st[k][0] * S, st[k][1] * S) == (x, y)]
        assert found, (site, level, x, y)
        panes = np.maximum(panes, hull(np.isin(lab, found)))
    for x0, y0, x1, y1 in MORE_WINDOWS.get((site, level), []):
        x0, y0, x1, y1 = (round(v / S) for v in (x0, y0, x1, y1))
        part = im[y0:y1, x0:x1]
        dark = np.zeros(im.shape[:2], bool)
        dark[y0:y1, x0:x1] = (part[:, :, 2] - part[:, :, 0] < 48) & (part.max(2) < 165)
        panes = np.maximum(panes, hull(dark))
    # The glass meets its frame: a px wider, but never onto the wall round it
    wall = np.clip((im[:, :, 2] - im[:, :, 0] - 45) / 25, 0, 1)
    panes = np.maximum(panes, cv2.dilate(panes, np.ones((3, 3), np.uint8)) * (1 - wall))
    colour = np.zeros_like(im)
    a = np.zeros(im.shape[:2], np.float32)
    if panes.any():
        # As in the animated city of 2026-12-07: lamplight screened over the glass, brighter toward the sill, so that the
        # painted bars and frame stay
        rows = np.arange(im.shape[0])[:, None] * np.ones((1, im.shape[1]))
        weight = cv2.GaussianBlur(panes, (0, 0), 6) + 1e-3
        middle = cv2.GaussianBlur((rows * panes).astype(np.float32), (0, 0), 6) / weight
        low = np.clip((rows - middle) / 14 + 0.5, 0, 1)
        lamp = mix(np.full_like(im, (22, 132, 235)), np.full_like(im, (66, 188, 255)), low)
        glass = 255 - (255 - im) * (255 - lamp * 0.92) / 255
        halo = np.clip(cv2.GaussianBlur(panes, (0, 0), 2.6), 0, 1) * 0.22
        a = np.maximum(halo, panes)
        colour = mix(np.full_like(im, (90, 176, 250)), glass, np.clip(panes * 1.5, 0, 1))
    bay = BAYS.get(site, {}).get(level)
    if bay:
        m = fill(im.shape, [bay], 3.0)
        # Lamp light warms what it falls on and leaves the ink lines
        warm = np.clip(im * np.array((1.0, 1.2, 1.32)) + (10, 24, 34), 0, 255)
        colour = np.where((m > a)[..., None], warm, colour)
        a = np.maximum(a, m * 0.75)
    return colour, a * (alpha / 255)


def save(name, colour, a):
    rgba = np.dstack([np.clip(colour, 0, 255), np.clip(a, 0, 1) * 255]).round().astype(np.uint8)
    cv2.imwrite(str(OUT / name), rgba, [cv2.IMWRITE_WEBP_QUALITY, 92])


def puff():
    """One puff of coal smoke: a lumpy cloud, lighter above and shaded below, soft at its edge."""
    n, z = 72, 4
    rng = np.random.default_rng(7)
    big = np.zeros((n * z, n * z), np.uint8)
    for i in range(9):
        t = i / 9 * 2 * np.pi
        cx, cy = n / 2 + np.cos(t) * 14, n / 2 + np.sin(t) * 11
        cv2.circle(big, (int(cx * z), int(cy * z)), int((9 + rng.random() * 5) * z), 255, -1)
    cv2.circle(big, (n * z // 2, n * z // 2), 16 * z, 255, -1)
    m = cv2.resize(big, (n, n), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    soft = cv2.GaussianBlur(m, (0, 0), 1.6)
    edge = np.clip(soft * (1 - cv2.GaussianBlur(m, (0, 0), 3.5)) * 3.2, 0, 1)
    yy = np.linspace(0, 1, n)[:, None, None]
    body = np.array((150, 156, 162), np.float32) * (1 - yy) + np.array((92, 96, 104), np.float32) * yy
    body = np.broadcast_to(body, (n, n, 3))
    colour = mix(body, np.full((n, n, 3), (66, 68, 76), np.float32), edge * 0.15)
    save("puff.webp", colour, soft * 0.86)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    layers = {l["id"]: l for l in json.loads((SET / "manifest.json").read_text())["layers"]}
    for site in ("lumber-mill", "steel-mill", "textile-mill", "refinery", "furniture-factory", "metal-works", "clothing-factory", "power-plant", "farm"):
        for level in (4,) if site == "farm" else (1, 2, 3, 4):
            out, im, alpha = idle(site, level, layers[site])
            changed = np.abs(out - im).max(2)
            if changed.max() > 6:
                a = cv2.dilate((changed > 4).astype(np.float32), np.ones((3, 3), np.uint8))
                save(f"{site}-l{level}-idle.webp", out, cv2.GaussianBlur(a, (0, 0), 0.6) * (alpha / 255))
            save(f"{site}-l{level}-lit.webp", *lit(site, level))
    puff()


if __name__ == "__main__":
    main()
