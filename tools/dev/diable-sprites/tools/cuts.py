# Cut definitions for the four views of the diable sheet, in the sheet's own pixels (1600x800).
# claims: (piece, polygon) in priority order; a sheet pixel goes to the first piece whose polygon holds it (None drops it).
# extra: hidden cloth added under a piece (shaded like the piece's own red, outlined where it meets the air), so a limb
#   that turns never opens a gap: arms and legs reach well under the torso, the torso closes behind the arms.
# nostroke: where a cut edge must not get the outline (the side view's near shoulder, which runs into the jacket).
# pole: the sheet's slanted pole, erased from every piece; the maça is redrawn upright as its own piece (maca.py).
# caps: a disc of hidden cloth round a limb's pivot, outlined, so the joint stays round however far it turns.
# grip: where the fist holds the maça; sleeve: the holding arm's sleeve, drawn from shoulder to grip when the sheet hides it.
VIEWS = {
 'front': dict(
  box=(228, 10, 515, 525), pole=(263, 30, 294, 510, 7.5), grip=(281, 310),
  claims=[
   ('head',     [(280,30),(480,30),(480,215),(468,225),(458,240),(440,252),(412,258),(382,270),(340,254),(318,247),(298,235),(285,215),(280,200)]),
   ('fist',     [(262,280),(285,274),(302,279),(306,292),(305,336),(296,344),(272,345),(256,336),(250,310)]),
   ('arm_free', [(440,253),(460,262),(485,290),(505,320),(515,350),(515,388),(500,402),(470,402),(462,382),(458,345),(452,300),(443,268)]),
   ('leg_a',    [(292,398),(382,398),(382,520),(286,520)]),
   ('leg_b',    [(382,398),(480,398),(480,520),(382,520)]),
   ('torso',    [(290,228),(470,228),(470,400),(290,400)]),
  ],
  extra=dict(
   torso=[[(306,273),(318,262),(318,350),(302,350),(298,300)]],
   arm_free=[[(418,262),(442,252),(452,300),(457,328),(432,328),(420,300)]],
   leg_a=[[(300,372),(381,372),(381,402),(298,402)]], leg_b=[[(383,372),(462,372),(464,402),(383,402)]],
  ),
  sleeve=dict(shoulder=(326,270), w=25),
  caps=dict(arm_free=17),   # a round shoulder (radius) round the pivot, so a raised arm keeps a round joint
  pivots=dict(head=(381,250), arm_free=(442,268), leg_a=(340,392), leg_b=(424,392), torso=(381,396)),
 ),
 'q34': dict(
  box=(510, 10, 790, 525), pole=(535, 30, 567, 486, 7.5), grip=(555, 310),
  claims=[
   ('head',     [(570,30),(775,30),(775,288),(745,290),(715,268),(700,252),(660,258),(630,270),(600,257),(580,242),(572,200)]),
   ('fist',     [(534,284),(560,277),(580,281),(588,298),(586,336),(575,344),(550,344),(530,332),(526,306)]),
   ('arm_free', [(698,252),(720,262),(745,300),(762,335),(778,352),(778,392),(760,404),(735,404),(720,392),(714,370),(710,345),(705,320),(700,290),(694,262)]),
   ('leg_a',    [(556,396),(641,396),(641,520),(550,520)]),
   ('leg_b',    [(641,396),(730,396),(730,520),(641,520)]),
   ('torso',    [(560,228),(745,228),(745,398),(560,398)]),
  ],
  extra=dict(
   torso=[[(586,274),(596,264),(596,345),(582,345),(578,300)]],
   arm_free=[[(675,262),(698,252),(704,310),(707,330),(686,330),(678,300)]],
   leg_a=[[(566,372),(640,372),(640,400),(562,400)]], leg_b=[[(642,372),(712,372),(714,400),(642,400)]],
  ),
  sleeve=dict(shoulder=(600,270), w=24),
  caps=dict(arm_free=16),   # a round shoulder (radius) round the pivot, so a raised arm keeps a round joint
  pivots=dict(head=(632,255), arm_free=(698,268), leg_a=(600,392), leg_b=(678,392), torso=(632,396)),
 ),
 'side': dict(
  box=(795, 10, 1035, 525), pole=(812, 42, 844, 486, 7.5), grip=(832, 310),
  claims=[
   ('head',     [(840,30),(1030,30),(1030,285),(1000,292),(975,282),(955,262),(955,245),(920,250),(888,258),(872,258),(855,248),(845,225),(840,200)]),
   ('fist',     [(814,288),(840,281),(858,284),(863,300),(862,336),(850,346),(825,342),(810,322)]),
   ('arm_free', [(896,262),(926,256),(958,262),(963,300),(965,345),(963,380),(957,407),(940,414),(915,414),(898,407),(893,380),(895,345),(892,300)]),
   ('leg_a',    [(868,398),(995,398),(995,520),(856,520)]),
   ('torso',    [(850,228),(1012,228),(1012,400),(850,400)]),
  ],
  extra=dict(
   torso=[[(893,262),(962,262),(968,398),(890,398)]],
   arm_free=[[(900,262),(955,262),(960,300),(896,300)]],
   leg_a=[[(878,372),(982,372),(980,421),(880,421)]],   # also under the glove that hangs past the hem
  ),
  nostroke=dict(arm_free=[[(880,240),(980,240),(980,292),(880,292)]]),
  hem_clone=(963, 336, 990, 397), hem_span=(890, 968),   # hem flames hidden by the near arm: this visible strip, repeated
  sleeve=dict(shoulder=(900,284), w=24),
  pivots=dict(head=(910,252), arm_free=(928,290), leg_a=(925,392), torso=(925,396)),
 ),
 'back': dict(
  box=(1038, 10, 1325, 525), pole=None, grip=(1285, 310),
  claims=[
   ('head',       [(1090,30),(1285,30),(1285,252),(1260,250),(1240,240),(1183,233),(1127,240),(1100,248),(1090,230)]),
   # the sheet's hanging right arm goes: a drawn sleeve and the front fist, mirrored, hold the maça as in the other views
   (None,         [(1252,250),(1262,262),(1285,290),(1305,325),(1318,348),(1318,405),(1255,405),(1256,330),(1251,300),(1253,265)]),
   ('arm_free',   [(1118,250),(1100,262),(1070,300),(1050,330),(1038,350),(1038,386),(1060,400),(1085,402),(1102,396),(1106,370),(1112,345),(1116,300),(1113,265)]),
   ('leg_a',      [(1085,398),(1179,398),(1179,520),(1085,520)]),
   ('leg_b',      [(1179,398),(1275,398),(1275,520),(1179,520)]),
   ('torso',      [(1090,226),(1275,226),(1275,400),(1090,400)]),
  ],
  extra=dict(
   torso=[[(1238,252),(1252,252),(1253,265),(1251,300),(1256,330),(1259,370),(1262,397),(1238,397)]],
   arm_free=[[(1112,252),(1136,258),(1134,325),(1115,325)]],
   leg_a=[[(1102,372),(1178,372),(1178,400),(1100,400)]], leg_b=[[(1180,372),(1258,372),(1260,400),(1180,400)]],
  ),
  sleeve=dict(shoulder=(1240,270), w=25),
  caps=dict(arm_free=17),   # a round shoulder (radius) round the pivot, so a raised arm keeps a round joint
  pivots=dict(head=(1183,245), arm_free=(1116,268), leg_a=(1135,392), leg_b=(1225,392), torso=(1183,396)),
 ),
}

# Goggle lenses (cx, cy, glass radius) in sheet pixels: the blink frame paints skin over the eye and a closed-lid arc.
EYES = {
 'front': [(341, 181, 17), (408, 178, 17)],
 'q34':   [(594, 186, 12), (650, 183, 18)],
 'side':  [(867, 182, 19)],
 'back':  [],
}
