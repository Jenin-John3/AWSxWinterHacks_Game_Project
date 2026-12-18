"""Characters that live outside the ropes. Each can jump, lean, blink
and operate both flippers or mittens with a tiny rigid rig."""
from sculpt import *

dark='202743';ice='d5f6f3';snow='fffae5';flame='fb5336';honey=gloss('ffb734');cyan='149ba8';pink='d92c62'
def spectator(which):
    m=Model(('Pip','Golu','Nim','Umpa')[which])
    cap=(flame,cyan,pink,dark)[which]
    skin=(dark,ice,'7ddcda',dark)[which]
    arm=(dark,'994635','54bdcb',dark)[which]
    brim=('fff0b2','ffba39','ffc251',snow)[which]
    m.bone('Body','Root',(0,.08,0))
    o=m.oval
    for s in (-1,1):o((s*.088,.044,.034),(.093,.045,.127),honey if which in (0,3) else cap,(0,s*12,0),10,6)
    o((0,.215,0),(.188,.215,.168),skin,n=14,m=9)
    o((0,.204,.062),(.158,.176,.126),snow,n=13,m=8)
    if which==3:
        # Referee stripes and a little whistle.
        for x in (-.09,0,.09):
            m.tube([(x,.099,.131-abs(x)*.3),(x,.195,.178-abs(x)*.28),(x,.28,.16-abs(x)*.25)],.019,dark,6)
        m.tube([(-.087,.334,.117),(0,.201,.209),(.088,.334,.117)],.01,flame,6)
        o((.008,.215,.217),(.046,.038,.027),honey,n=9,m=6)
        m.tube([(.003,.224,.219),(.076,.251,.218)],.019,honey,6)
    else:
        m.hoop((0,.317,0),.159,.029,cap,n=14,sides=6,stretch=.91)
        m.tube([(-.084,.302,.129),(-.135,.242,.145),(-.114,.146,.171)],.035,cap,7,2)
        m.tube([(-.126,.191,.163),(-.121,.172,.168)],.038,brim,7)
        if which==1:
            for i in range(2):o((0,.137+.078*i,.183),(.025,.024,.014),dark,n=8,m=5)
    m.bone('Head','Body',(0,.339,0))
    o((0,.469,.003),(.205,.181,.171),skin,n=16,m=10)
    if which in (0,3):
        for s in (-1,1):o((.068*s,.442,.111),(.109,.111,.074),snow,(0,0,s*16),10,8)
        o((0,.407,.184),(.061,.032,.055),honey,n=11,m=7)
        o((0,.387,.182),(.045,.02,.04),'dd5925',n=10,m=6)
    if which==1:
        m.tube([(0,.442,.156),(0,.444,.207),(-.023,.458,.302)],[.042,.034,.004],'ff862c',9)
        for i in range(5):o(((i-2)*.029,.382+abs(2-i)*.009,.152),(.011,.011,.012),dark,n=7,m=5)
    if which==2:
        for s in (-1,1):
            for j in range(2):
                m.tube([(.13*s,.479+j*.072,.015),(.202*s,.41+j*.084,.039),(.224*s,.336+j*.077,.057)],
                       [.074,.051,.004],ice,7)
            m.tube([(s*.127,.564,0),(s*.193,.616,.009),(s*.212,.682,.033)],[.061,.046,.003],honey,9)
        o((0,.449,.116),(.168,.114,.072),'36506f',n=13,m=8)
        o((0,.398,.19),(.062,.036,.012),dark,n=10,m=6)
        o((0,.385,.201),(.036,.014,.011),'f96383',n=9,m=6)
    m.bone('Eyes','Head',(0,.464,.164))
    for s in (-1,1):
        z=(.181,.158,.189,.181)[which]
        o((s*.077,.47,z),(.024,.033,.013),gloss(dark if which!=2 else snow),n=9,m=6)
        if which!=2:o((s*.077-.005,.48,z+.011),(.007,.008,.004),snow,n=7,m=5)
        o((s*.129,.428,z-.023),(.025,.012,.011),'ff9681',(0,0,s*15),8,5)
    m.bone('Head')
    if which==0:
        m.tube([(.207*cos(i*pi/10),.465+.192*sin(i*pi/10),-.007) for i in range(11)],.019,flame,6)
        for s in (-1,1):
            o((s*.192,.46,-.009),(.054,.089,.083),flame,n=9,m=7)
            o((s*.237,.461,-.01),(.024,.053,.051),honey,n=8,m=6)
        for s in (-1,1):m.tube([(0,.604,.055),(.044*s,.673,.049),(.07*s,.684,.036)],[.047,.024,.001],dark,7)
    else:
        m.loft([(.555,.192,.169,0,0),(.609,.185,.156,0,0),(.67,.141,.119,-.023,-.011),
                (.714,.058,.056,-.054,-.026)],cap,14)
        m.hoop((0,.557,0),.183,.028,brim,n=16,sides=6,stretch=.91)
        if which!=3:o((-.074,.717,-.032),(.062,.061,.057),snow,n=11,m=7)
        else:
            o((0,.566,.135),(.181,.021,.13),dark,n=12,m=6)
            m.star((0,.617,.172),.043,honey,5,.006,pi*.5)
    for s,tag in ((-1,'L'),(1,'R')):
        m.bone('Hand'+tag,'Body',(s*.146,.271,0))
        o((s*.201,.224,.036),(.065,.127,.068),arm,(21,0,s*22),11,7)
        o((s*.224,.16,.081),(.057,.064,.059),cap if which in (1,2) else dark,n=9,m=6)
        if which==2 and s==1:
            m.tube([(.23,.106,.094),(.267,.711,.108)],.015,honey,7)
            m.face([(.263,.688,.108),(.525,.625,.119),(.254,.511,.108)],pink)
            m.star((.342,.611,.118),.046,snow,4,.006)
    if which==0:
        m.bone('Body')
        m.loft([(.073,.074,.065,0,.204),(.242,.111,.088,0,.237)],flame,12)
        for i in range(3):
            x=.06*(i-1)
            m.face([(x*.68-.011,.078,.269-abs(x)*.22),(x-.016,.231,.326-abs(x)*.26),
                    (x+.016,.231,.326-abs(x)*.26),(x*.68+.011,.078,.269-abs(x)*.22)],snow)
        for i in range(8):
            a=i*TAU/8
            o((.081*sin(a),.253+.019*(i%2),.237+.061*cos(a)),(.035,.037,.034),snow if i%3 else 'ffdb6b',n=7,m=5)
        o((0,.27,.238),(.071,.05,.06),'fff1ac',n=8,m=5)
    return m

def crowd():return [spectator(i) for i in range(4)]
