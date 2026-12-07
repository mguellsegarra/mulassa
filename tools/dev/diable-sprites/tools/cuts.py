# Cut definitions for the four views of the diable sheet, in the sheet's own pixels (1600x800).
# claims: (piece, polygon) in priority order; a sheet pixel goes to the first piece whose polygon holds it (None drops it).
#   leg_a / leg_b take a whole trouser and its shoe: cut.py splits them at the hem into the trouser (it bends) and the foot.
#   arm_free is the free arm's sleeve (it bends at the elbow), hand its glove; fist is the glove on the maça, glove only.
# extra: hidden cloth added under a piece (shaded like the piece's own red, outlined where it meets the air), so a limb
#   that turns never opens a gap.
# nostroke: where a cut edge must not get the outline (a sleeve's top, which runs into the jacket with no line on the sheet).
# pole: the sheet's slanted pole, erased from every piece down to the floor; the maça is its own piece (maca.py).
# grip: where the fist holds the pole; wrist: where the holding sleeve meets the fist. shoulder: the holding sleeve's root.
#   These are the sheet's (right hand); cut.py moves the maça to her left hand and writes the new ones to cuts.json.
# pivots: head (neck), torso (hip centre), arm_free (shoulder), hand (wrist), leg_a / leg_b (hip joints).
# side: the sheet shows one barrel for both legs; near: the x range of the near trouser, far: the far one's offset behind.
# shoe: which shoe both feet use when the other is crossed by the pole ('mirror' flips it: front and back are symmetric).
VIEWS = {
 'front': dict(
  box=(228, 10, 515, 525), pole=(263, 30, 294, 516, 7.5), grip=(281, 310), wrist=(299, 318), shoulder=(314, 278),
  claims=[
   ('head',     [(280,30),(480,30),(480,215),(468,225),(458,240),(440,252),(412,258),(382,270),(340,254),(318,247),(298,235),(285,215),(280,200)]),
   ('fist',     [(246,284),(262,277),(285,273),(295,277),(296,300),(293,328),(286,344),(268,347),(252,338),(242,310)]),
   (None,       [(284,272),(298,260),(318,260),(318,300),(313,345),(290,345),(284,300)]),   # the sheet's holding sleeve: the maça is in her left hand now
   ('hand',     [(458,352),(468,345),(500,334),(516,346),(524,372),(522,404),(488,408),(462,404),(455,382)]),   # not the jacket's edge beside it
   ('arm_free', [(438,250),(462,260),(488,290),(506,320),(516,346),(500,334),(468,345),(452,352),(446,352),(437,330),(433,296),(432,266)]),
   ('leg_a',    [(294,393),(381,393),(381,520),(280,520)]),
   ('leg_b',    [(381,393),(482,393),(482,520),(381,520)]),
   ('torso',    [(286,226),(472,226),(472,400),(286,400)]),
  ],
  extra=dict(
   torso=[[(306,273),(318,262),(318,350),(302,350),(298,300)], [(433,268),(446,266),(452,300),(458,350),(462,392),(446,392),(438,330)]],
   arm_free=[[(424,262),(440,250),(440,320),(428,300)]],
   hand=[[(460,343),(496,333),(499,341),(463,350)]],
   leg_a=[[(300,372),(381,372),(381,402),(298,402)]], leg_b=[[(383,372),(462,372),(464,402),(383,402)]],
  ),
  nostroke=dict(arm_free=[[(415,238),(475,238),(462,264),(415,264)]], hand=[[(440,320),(510,320),(510,350),(440,356)]]),
  full=('torso',),   # a torso edge cut against an arm shows when the arm moves: it gets the whole outline
  shoe=('leg_b', 'mirror'),
  pivots=dict(head=(381,250), arm_free=(448,274), hand=(474,346), leg_a=(340,392), leg_b=(424,392), torso=(381,396)),
 ),
 'q34': dict(
  box=(510, 10, 790, 525), pole=(535, 30, 567, 516, 8.5), grip=(555, 310), wrist=(576, 318), shoulder=(594, 278),
  claims=[
   ('head',     [(570,30),(775,30),(775,288),(745,290),(715,268),(700,252),(660,258),(630,270),(600,257),(580,242),(572,200)]),
   ('fist',     [(528,286),(556,277),(572,281),(574,300),(572,326),(562,340),(550,346),(530,334),(522,306)]),   # glove only, not the cuff below it
   (None,       [(560,280),(575,262),(596,262),(596,300),(590,345),(566,345),(560,300)]),   # the sheet's holding sleeve
   ('hand',     [(710,354),(740,336),(764,342),(774,370),(772,396),(742,400),(716,394),(704,374)]),
   ('arm_free', [(696,250),(720,262),(745,300),(762,335),(766,344),(740,336),(710,354),(704,354),(698,330),(692,296),(688,262)]),
   ('leg_a',    [(566,393),(641,393),(641,520),(560,520)]),   # left of x 566 is the pole's edge, not cloth
   ('leg_b',    [(641,393),(732,393),(732,520),(641,520)]),
   ('torso',    [(558,226),(748,226),(748,400),(558,400)]),
  ],
  extra=dict(
   torso=[[(578,274),(596,264),(596,345),(580,345),(576,300)], [(690,268),(702,268),(712,392),(702,392),(696,330)]],
   arm_free=[[(676,262),(694,250),(694,320),(680,300)]],
   hand=[[(718,348),(742,336),(760,340),(718,354)]],
   leg_a=[[(566,372),(640,372),(640,400),(562,400)]], leg_b=[[(642,372),(712,372),(714,400),(642,400)]],
  ),
  nostroke=dict(arm_free=[[(668,238),(730,238),(716,264),(668,264)]], hand=[[(700,320),(770,320),(770,342),(700,358)]]),
  full=('torso',),
  shoe=('leg_b', 'copy'),
  near_grip=(748, 338),   # her left (near) fist on the pole low at her side: the sleeve hangs nearly straight
  pivots=dict(head=(632,255), arm_free=(702,274), hand=(738,344), leg_a=(600,392), leg_b=(678,392), torso=(632,396)),
 ),
 'side': dict(
  box=(795, 10, 1035, 525), pole=(812, 42, 844, 516, 7.5), grip=(832, 310), wrist=(856, 318), shoulder=(900, 280),
  claims=[
   ('head',     [(840,30),(1030,30),(1030,285),(1000,292),(975,282),(955,262),(955,245),(920,250),(888,258),(872,258),(855,248),(845,225),(840,200)]),
   ('fist',     [(812,290),(838,282),(853,286),(855,300),(855,338),(846,347),(824,344),(808,322)]),
   (None,       [(846,284),(866,284),(868,290),(862,305),(859,330),(856,346),(846,346)]),   # the sheet's far (holding) sleeve
   ('hand',     [(896,343),(930,341),(954,341),(956,360),(956,392),(952,401),(945,406),(934,408),(925,409),(914,408),(906,405),(900,398),(897,388),(895,370)]),
   ('arm_free', [(900,262),(928,256),(954,262),(960,290),(965,320),(966,346),(930,342),(896,346),(893,320),(895,290)]),
   ('leg_a',    [(866,398),(995,398),(995,520),(856,520)]),
   ('torso',    [(850,228),(1012,228),(1012,400),(850,400)]),
  ],
  extra=dict(
   torso=[[(893,262),(962,262),(966,394),(890,394)]],
   arm_free=[[(900,262),(955,262),(960,300),(896,300)]],
   hand=[[(902,334),(958,334),(960,348),(900,348)]],
  ),
  # nostroke: only the sleeve's shoulder (it reaches forward now, so its sides show)
  nostroke=dict(arm_free=[[(880,240),(980,240),(980,268),(880,268)]], hand=[[(890,330),(970,330),(970,350),(890,350)]],
                head=[[(880,236),(960,236),(960,264),(880,264)]]),
  full=('arm_free', 'torso'),   # the sheet draws this sleeve flat on the jacket: once cut it needs its own outline
  hem_clone=(963, 336, 990, 397), hem_span=(890, 968),
  near=(877, 945), far=22,
  far_shoulder=(918, 280), near_grip=(842, 290),   # arm forward at chest height: the pole clears the face, lands before the toe, in reach while breathing
  no_neck=[[(985,250),(1040,250),(1040,305),(1003,305)]],   # her left hand holds now: the far arm hangs behind, the near fist on the pole
  pivots=dict(head=(910,252), arm_free=(928,282), hand=(930,345), leg_a=(911,392), leg_b=(933,392), torso=(925,396)),
 ),
 'back': dict(
  box=(1038, 10, 1325, 525), pole=None, grip=(1290, 368), wrist=(1288, 342), shoulder=(1246, 274),
  claims=[
   ('head',       [(1090,30),(1285,30),(1285,252),(1260,250),(1240,240),(1183,233),(1127,240),(1100,248),(1090,230)]),
   ('fist',       [(1262,346),(1290,338),(1314,344),(1322,370),(1320,400),(1290,404),(1265,394),(1258,370)]),
   ('sleeve_hold',[(1240,256),(1262,262),(1290,292),(1312,325),(1316,344),(1290,338),(1262,346),(1256,346),(1253,330),(1250,300),(1236,268)]),
   ('hand',       [(1046,346),(1075,338),(1100,346),(1106,372),(1100,400),(1072,404),(1048,394),(1042,370)]),
   ('arm_free',   [(1118,250),(1100,262),(1070,300),(1050,330),(1044,346),(1075,338),(1100,346),(1108,346),(1114,345),(1116,300),(1113,262)]),
   ('leg_a',      [(1085,393),(1179,393),(1179,520),(1085,520)]),
   ('leg_b',      [(1179,393),(1275,393),(1275,520),(1179,520)]),
   ('torso',      [(1090,226),(1275,226),(1275,400),(1090,400)]),
  ],
  extra=dict(
   torso=[[(1238,252),(1252,252),(1256,300),(1262,398),(1248,398),(1244,330)], [(1104,268),(1116,268),(1116,330),(1110,398),(1100,398)]],
   hand=[[(1058,336),(1094,336),(1096,348),(1056,348)]],
   fist=[[(1270,336),(1304,336),(1306,348),(1268,348)]],
   leg_a=[[(1102,372),(1178,372),(1178,400),(1100,400)]], leg_b=[[(1180,372),(1258,372),(1260,400),(1180,400)]],
  ),
  nostroke=dict(arm_free=[[(1095,238),(1140,238),(1140,300),(1095,300)]], sleeve_hold=[[(1215,238),(1265,238),(1265,300),(1215,300)]],
                hand=[[(1040,326),(1110,326),(1110,350),(1040,350)]], fist=[[(1255,326),(1325,326),(1325,350),(1255,350)]]),
  full=('torso',),
  shoe=None,
  pivots=dict(head=(1183,245), arm_free=(1112,274), hand=(1074,344), sleeve_hold=(1250,274), leg_a=(1135,392), leg_b=(1225,392), torso=(1183,396)),
 ),
}

# Goggle lenses (cx, cy, glass radius) in sheet pixels: the blink frame paints skin over the eye and a closed-lid arc.
EYES = {
 'front': [(341, 181, 17), (408, 178, 17)],
 'q34':   [(594, 186, 12), (650, 183, 18)],
 'side':  [(867, 182, 19)],
 'back':  [],
}
