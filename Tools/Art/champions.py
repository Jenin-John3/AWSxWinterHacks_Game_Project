"""A pair of mittened winter wrestlers with readable, contrasting silhouettes.
Vertex-painted shapes, no external models, textures or rigs.
"""
from sculpt import *

snow='fff5df'
midnight='212949'
coal='271f34'

def fighter(blue=False):
    m=Model('Kullu' if blue else 'Mirchi')
    # Large areas of solid colour let the pose carry the expression.
    if blue:
        coat,mitt,shade,scarf,pants='37b8d6','2359a8','17458a','ecfcf9','253959'
        skin,hair,blush='e7a372','302337','e78261'
    else:
        coat,mitt,shade,scarf,pants='fc5536','b62e38','832541','ffbd41','372b4c'
        skin,hair,blush='c9794e','302032','c05542'

    o=m.oval
    m.bone('Pelvis','Root',(0,.718,0))
    m.loft([(.506,.15,.094,0,0),(.55,.26,.18,0,0),(.63,.303,.22,0,0),
        (.735,.28,.216,0,0),(.784,.237,.192,0,0)],pants,20,.87)
    m.bone('Chest','Pelvis',(0,.817,0))
    # Rounded bell-shaped anorak. One broad trim and one small fastening.
    m.loft([(.595,.24,.172,0,0,shade),(.621,.311,.248,0,0,shade),(.680,.331,.264,0,0,shade),(.686,.332,.265,0,0),(.714,.334,.269,0,0),
        (.857,.338,.266,0,0),(1.037,.321,.244,0,0),(1.108,.32,.227,0,0),
        (1.174,.282,.202,0,0),(1.24,.205,.171,0,0)],coat,22,.88)
    o((0,.978,.247),(.039,.058,.023),scarf,(0,0,0),12,7,.7)
    m.hoop((0,1.178,-.025),.288,.098,scarf,n=28,sides=10,stretch=.96)
    m.bone('Scarf','Chest',(-.205,1.17,-.203))
    # A single flat, tapered tail, animated from the collar.
    m.loft([(.816,.066,.026,-.476,-.324),(.829,.102,.026,-.472,-.329),
            (.986,.087,.036,-.391,-.296),(1.114,.083,.045,-.322,-.251),
            (1.191,.054,.031,-.197,-.198)],scarf,12,.67)

    for sign,key in ((-1,'L'),(1,'R')):
        x=sign*.363
        m.bone('Arm'+key,'Chest',(x,1.067,0))
        m.loft([(.735,.091,.111,x,0),(.787,.136,.149,x,0),(.955,.143,.153,x,0),
            (1.036,.153,.153,x,0),(1.113,.133,.129,x-sign*.016,0),
            (1.152,.061,.071,x-sign*.026,0)],coat,16)
        m.bone('Fore'+key,'Arm'+key,(x,.778,0))
        m.loft([(.535,.116,.131,x,0),(.59,.135,.138,x,0),
            (.704,.143,.158,x,0),(.798,.142,.15,x,0),(.861,.090,.1,x,0)],coat,16)
        m.band(x,.617,0,.15,.158,.090,scarf,18,.024)
        m.bone('Glove'+key,'Fore'+key,(x,.484,0))
        o((x,.472,.043),(.171,.17,.184),mitt,(0,0,-sign*11),18,12,.87)
        o((x-sign*.135,.487,.116),(.076,.099,.082),mitt,(0,0,sign*19),12,8)
        # Knit trousers tucked into snow boots.
        lx=sign*.166
        m.bone('Thigh'+key,'Pelvis',(lx,.661,0))
        m.loft([(.372,.114,.12,lx,0),(.445,.133,.142,lx,.014),(.55,.14,.152,lx,0),
            (.638,.151,.16,lx,0),(.711,.121,.127,lx,0)],pants,16)
        m.bone('Shin'+key,'Thigh'+key,(lx,.405,.001))
        o((lx,.405,.005),(.137,.141,.145),pants,n=15,m=10)
        m.band(lx,.324,0,.133,.14,.18,pants,16,.029)
        m.band(lx,.322,0,.151,.155,.08,scarf,18,.019)
        m.band(lx,.221,0,.148,.154,.151,mitt,18,.032)
        m.bone('Foot'+key,'Shin'+key,(lx,.156,0))
        m.loft([(.016,.148,.216,lx,.060),(.067,.171,.245,lx,.066),
            (.138,.154,.238,lx,.059),(.188,.142,.196,lx,.028),
            (.217,.12,.16,lx,.006)],mitt,18,.81)
        m.band(lx,.035,.057,.174,.248,.066,snow,20,.024)

    m.bone('Head','Chest',(0,1.22,.013))
    # Facial features follow the local surface of a rounded superellipsoid.
    # Keep the cheeks visible in a three-quarter view even at phone scale.
    y0=1.633
    xr,yr,zr=.468,.422,.414
    shape=.837
    def face_z(x,y):
        w=2/shape
        return .047+zr*max(0,1-abs(x/xr)**w-abs((y-y0)/yr)**w)**(1/w)
    o((0,y0,.047),(xr,yr,zr),skin,n=36,m=22,shape=shape)
    if blue:
        # Frost's round-eared hood, with a dark lock above the forehead.
        o((0,1.707,-.076),(.541,.512,.464),coat,n=32,m=18,shape=.86)
        for side,key in ((-1,'L'),(1,'R')):
            m.bone('Ear'+key,'Head',(side*.373,2.012,-.067))
            o((side*.398,2.085,-.073),(.148,.158,.131),coat,(0,0,-side*12),18,10)
            o((side*.407,2.104,.047),(.080,.087,.031),mitt,n=14,m=9)
            m.bone('Head')
        o((0,1.972,.221),(.362,.141,.151),hair,n=26,m=14)
        m.bone('Pom','Head',(0,1.934,.305))
        o((-.115,1.934,.346),(.191,.082,.076),hair,(0,0,18),18,10)
        o((.115,1.936,.322),(.177,.078,.098),hair,(0,0,-19),18,10)
        m.bone('Head')
        # A wide padded hood rim caps the hairline.
        m.loft([(1.974,.407,.349,0,.048),(2.049,.426,.381,0,.034),
                (2.13,.364,.322,0,-.015),(2.189,.263,.222,0,-.023),(2.222,.05,.046,0,-.06)],coat,28,.86)
    else:
        # A chilli-red pom hat worn cocked above one eyebrow.
        o((0,1.699,-.074),(.474,.324,.392),hair,n=28,m=15,shape=.88)
        for side,key in ((-1,'L'),(1,'R')):
            m.bone('Ear'+key,'Head',(side*.411,1.585,.037))
            o((side*.445,1.577,.039),(.077,.105,.064),skin,n=15,m=9)
            m.bone('Head')
            o((side*.403,1.744,.109),(.085,.155,.164),hair,(0,0,side*4),16,11,.88)
        o((-.182,1.894,.306),(.219,.091,.104),hair,(0,0,14),20,12)
        o((.144,1.881,.326),(.186,.085,.09),hair,(0,0,-22),19,11)
        o((.334,1.85,.209),(.102,.121,.09),hair,(0,0,25),16,10)
        m.loft([(-.05,.468,.411,0,0),(.04,.479,.429,0,0),(.152,.415,.401,-.015,0),
            (.257,.319,.31,-.049,0),(.329,.222,.213,-.080,0),(.373,.086,.089,-.131,0)],
            coat,32,.92,(0,0,-7),(0,1.908,.003))
        m.loft([(-.096,.463,.422,0,0),(-.068,.505,.46,0,0),
            (.058,.512,.465,0,0),(.093,.472,.431,0,0)],'f93531',32,.89,(0,0,-7),(0,1.942,.019))
        m.bone('Pom','Head',(-.094,2.222,-.007))
        o((-.119,2.322,-.007),(.144,.142,.147),scarf,n=22,m=13)
        m.bone('Head')

    eye_y=1.583 if blue else 1.58
    for side,key in ((-1,'L'),(1,'R')):
        ex=side*.159
        ez=face_z(ex,eye_y)
        m.bone('Eyes'+key,'Head',(ex,eye_y,ez))
        o((ex,eye_y,ez),(.044,.083,.022),gloss(coal,72),(0,side*11,0),16,10,.9)
        o((ex-.009,eye_y+.034,ez+.018),(.012,.015,.008),snow,n=9,m=6)
        m.bone('Brow'+key,'Head',(ex,eye_y+.134,ez))
        m.tube([(ex+side*k,eye_y+.137+.006*cos(k*30)+side*k*(.22 if not blue else -.035),
            face_z(ex+side*k,eye_y+.14)+.002) for k in (-.047,0,.047)],[.009,.014,.009],hair,8,3)
        m.bone('Head')
        cheek_x=side*.273
        o((cheek_x,1.494,face_z(cheek_x,1.494)),(.056,.026,.009),blush,
            (9,side*28,0),14,7)
    m.bone('Jaw','Head',(0,1.432,face_z(0,1.432)))
    m.tube([(k,1.431+(.018 if blue else .026)*(k/.065)**2,face_z(k,1.438)+.008)
        for k in (-.065,-.036,0,.036,.065)],[.009,.011,.012,.011,.009],coal,8,3)
    return m
