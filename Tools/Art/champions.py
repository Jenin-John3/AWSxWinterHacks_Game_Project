"""Two original athletes. Directional, wrapped winter training kit.
Mesh sections use the same bind pivots as the procedural animation rig.
"""
from sculpt import *

snow='fffbec'
ink='151628'
deep='121729'

def fighter(blue=False):
    m=Model('Kullu' if blue else 'Mirchi')
    if blue:
        jersey,glove,shadow,trim='1477e6','195dcc','123172','72ecff'
        skin,hair,light='e8a167','131c33','364365'
    else:
        jersey,glove,shadow,trim='eb392d','e82d30','711735','ffbb38'
        skin,hair,light='bc6240','211622','45303b'
    o=m.oval
    m.bone('Pelvis','Root',(0,.742,0))
    m.loft([(.526,.153,.12,0,0),(.54,.251,.181,0,0),(.63,.29,.20,0,0),
            (.72,.231,.163,0,0),(.789,.209,.142,0,0)],deep,18,.82)
    # A single sash moves with the pelvis. The shirt tucks inside it.
    m.loft([(.704,.289,.216,0,0),(.719,.303,.224,0,0),(.741,.299,.224,0,0),
            (.749,.298,.224,0,0,trim),(.775,.294,.222,0,0,trim),
            (.78,.292,.221,0,0),(.805,.286,.224,0,0),(.814,.275,.218,0,0)],shadow,30,.76)

    # Broad shoulders, a clear waist and a diagonally cut training singlet.
    m.bone('Chest','Pelvis',(0,.845,0))
    m.loft([(.726,.197,.132,0,0),(.767,.216,.145,0,0),
            (.86,.267,.196,0,0),(.998,.329,.227,0,.016),
            (1.115,.366,.232,0,.009),(1.184,.376,.209,0,0),
            (1.252,.301,.17,0,0),(1.318,.146,.15,0,-.012)],jersey,26,.84)
    for k in (-1,1):
        # Contrast panels on the side of the ribs.
        o((k*.28,.997,-.04),(.076,.209,.149),shadow,(0,0,-k*18),16,9,.9)
    m.band(0,1.314,0,.156,.151,.189,skin,18,.028)
    m.hoop((0,1.257,-.018),.213,.058,shadow,n=26,sides=9,stretch=.9)
    m.hoop((0,1.298,-.013),.201,.039,trim,n=26,sides=9,stretch=.89)
    # One continuous chevron echoing the mountain crest.
    for s in (-1,1):
        m.tube([(0,1.003,.241),(s*.146,1.08,.238),(s*.244,1.181,.17),
                (s*.261,1.245,.079),(s*.238,1.258,-.063)],
                [.016,.029,.032,.03,.021],trim,7,3)
    m.bone('Scarf','Chest',(-.141,1.25,-.156))
    m.loft([(.904,.067,.022,-.273,-.302),(.941,.087,.03,-.28,-.288),
            (1.126,.065,.025,-.194,-.252),(1.28,.051,.025,-.141,-.166)],trim,10,.67)
    for s,key in ((-1,'L'),(1,'R')):
        x=s*.369
        m.bone('Arm'+key,'Chest',(x,1.137,0))
        o((x,1.113,.002),(.165,.173,.164),skin,n=18,m=12)
        o((x,.961,.008),(.142,.207,.142),skin,n=16,m=11)
        m.band(x,.943,.003,.146,.146,.076,shadow,18,.016)
        m.band(x,.922,.005,.149,.149,.018,trim,18,.006)
        m.bone('Fore'+key,'Arm'+key,(x,.809,0))
        m.loft([(.526,.084,.086,x,0),(.632,.111,.117,x,.006),(.729,.139,.138,x,.009),
                (.81,.122,.127,x,0),(.878,.081,.089,x,0)],skin,18)
        m.band(x,.65,.004,.134,.14,.118,snow,18,.012)
        m.band(x,.648,.004,.138,.144,.015,shadow,18,.005)
        # Compact boxing glove with a darker palm, a cuff and an inset thumb.
        m.band(x,.561,.006,.152,.154,.131,glove,18,.021)
        m.band(x,.601,.006,.156,.158,.036,shadow,18,.008)
        m.bone('Glove'+key,'Fore'+key,(x,.466,0))
        o((x,.457,-.026),(.179,.169,.155),shadow,(0,0,-s*9),20,12,.75)
        o((x,.433,.045),(.191,.167,.18),gloss(glove,110),(0,0,-s*9),20,13,.76)
        o((x-s*.147,.48,.103),(.081,.114,.091),glove,(-18,0,s*19),14,9,.84)
        m.band(x,.566,.006,.16,.162,.025,trim,18,.005)
        # Tights, short trunks and high-top boots.
        lx=s*.157
        m.bone('Thigh'+key,'Pelvis',(lx,.684,0))
        m.loft([(.352,.109,.118,lx,0),(.438,.132,.133,lx,.011),(.557,.146,.153,lx,0),
                (.669,.153,.168,lx,-.005),(.72,.122,.12,lx,0)],deep,16)
        m.loft([(.467,.153,.171,lx,0),(.485,.163,.18,lx,0),(.588,.143,.161,lx,0),
                (.652,.125,.129,lx,0)],shadow,16)
        m.band(lx,.485,0,.165,.183,.034,jersey,18,.01)
        m.bone('Shin'+key,'Thigh'+key,(lx,.404,.001))
        o((lx,.408,.005),(.122,.132,.131),deep,n=16,m=9)
        m.band(lx,.301,0,.118,.128,.208,deep,18,.024)
        m.band(lx,.265,0,.136,.143,.167,jersey,18,.024)
        m.band(lx,.333,0,.141,.146,.044,trim,18,.009)
        m.bone('Foot'+key,'Shin'+key,(lx,.156,0))
        m.loft([(.029,.125,.184,lx,.061),(.068,.149,.229,lx,.06),
                (.133,.145,.229,lx,.06),(.19,.129,.17,lx,.018),
                (.226,.114,.148,lx,0)],shadow,18,.81)
        m.loft([(.009,.149,.219,lx,.062),(.022,.158,.24,lx,.062),(.064,.157,.236,lx,.062),(.072,.15,.229,lx,.062)],snow,20,.80)
        m.band(lx,.191,.116,.122,.094,.058,jersey,16,.018)

    # An athletic, slightly exaggerated head with a distinct jaw.
    m.bone('Head','Chest',(0,1.322,.009))
    levels=[(1.33,.071,.122,0,.088),(1.37,.185,.212,0,.074),
            (1.431,.257,.26,0,.048),(1.541,.319,.293,0,.023),
            (1.634,.333,.311,0,.013),(1.742,.34,.311,0,.006),
            (1.841,.322,.294,0,.004),(1.928,.245,.212,0,0),(1.977,.085,.075,0,0)]
    m.loft(levels,skin,36,.81)
    def face_z(x,y):
        for a,b in zip(levels,levels[1:]):
            if y<=b[0]:
                u=max(0,(y-a[0])/(b[0]-a[0]))
                r,d,_,off=(a[j]+(b[j]-a[j])*u for j in range(1,5))
                n=2/.81
                return off+d*max(0,1-abs(x/r)**n)**(1/n)
        raise ValueError('Outside face')
    for s,key in ((-1,'L'),(1,'R')):
        m.bone('Ear'+key,'Head',(s*.303,1.565,.011))
        o((s*.325,1.55,.004),(.061,.081,.047),skin,(0,0,-s*13),14,9)
        m.bone('Head')
    # Close-cropped sides. Mirchi's forelock sweeps to his right. Kullu
    # has a tied topknot and a blue elastic band to keep it out of the way.
    o((0,1.711,-.103),(.355,.323,.309),hair,n=28,m=16,shape=.83)
    for s in (-1,1):
        o((s*.294,1.692,.069),(.058,.143,.126),hair,(7,0,-s*8),14,9,.8)
    m.loft([(1.79,.33,.29,0,-.01),(1.867,.374,.354,0,-.021),
            (1.969,.336,.312,0,-.063),(2.032,.248,.24,0,-.1),
            (2.062,.112,.118,0,-.112)],hair,28,.9)
    if blue:
        m.loft([(1.769,.348,.325,0,-.009),(1.784,.367,.37,0,-.025),
                (1.853,.377,.389,0,-.038),(1.872,.37,.371,0,-.035)],shadow,32,.83)
        m.loft([(1.78,.366,.37,0,-.024),(1.8,.376,.38,0,-.026)],trim,32,.82)
        m.bone('Pom','Head',(0,1.985,-.12))
        m.band(0,2.052,-.131,.118,.118,.103,jersey,18,.015)
        o((0,2.153,-.17),(.191,.139,.178),hair,(-13,0,0),22,12,.82)
        for i in (-1,1):
            o((i*.087,2.135,-.114),(.078,.112,.106),light,(9,0,i*19),13,9)
    else:
        m.loft([(-.049,.351,.343,0,-.019),(-.035,.37,.367,0,-.024),
                (.049,.378,.382,0,-.034),(.063,.371,.368,0,-.038)],
                glove,32,.85,(0,0,4),(0,1.816,.002))
        m.bone('Pom','Head',(.012,1.89,.13))
        for i in range(4):
            x=-.245+.137*i
            height=[.19,.257,.298,.233][i]
            y=1.829+abs(i-2)*.012
            m.loft([(y,.081,.121,x,.131),(y+.062,.124,.19,x,.173),
                    (y+height*.64,.121,.163,x+.006,.125),
                    (y+height*.85,.087,.104,x+.082,.061),
                    (y+height,.014,.014,x+.138,-.035)],hair if i!=1 else light,16,.9)
    m.bone('Head')
    # Set the eyes into the face instead of painting a smile or cheek dots.
    for s,key in ((-1,'L'),(1,'R')):
        x=s*.136;y=1.593;z=face_z(x,y)
        m.bone('Eyes'+key,'Head',(x,y,z))
        o((x,y,z-.003),(.081,.037,.019),snow,(0,s*15,s*10),20,10,.83)
        px=x-s*.011
        o((px,y,face_z(px,y)+.012),(.031,.038,.012),ink,(0,s*14,0),14,9)
        o((px-.008,y+.009,face_z(px,y)+.023),(.007,.008,.005),snow,n=9,m=6)
        eyelid=[(x+s*d,y+h,face_z(x+s*d,y+h)+.009)
                for d,h in [(-.077,.001),(-.029,.027),(.035,.037),(.089,.036)]]
        m.tube(eyelid,[.005,.011,.011,.004],ink,7,3)
        m.bone('Brow'+key,'Head',(x,y+.064,z))
        brow=[(x+s*d,y+h,face_z(x+s*d,y+h)+.011)
              for d,h in [(-.091,.038),(-.055,.045),(.037,.086),(.077,.091),(.104,.076)]]
        m.tube(brow,[.011,.024,.021,.018,.005],ink,9,2)
    m.bone('Head')
    o((0,1.533,.307),(.034,.041,.031),skin,(13,0,0),14,9,.92)
    m.bone('Jaw','Head',(0,1.448,face_z(0,1.448)))
    path=[(-.078,-.009),(-.036,.001),(.023,.003),(.076,.002 if blue else -.007)]
    m.tube([(x,1.448+y,face_z(x,1.448+y)+.008) for x,y in path],
           [.005,.009,.009,.004],ink,8,3)
    return m
