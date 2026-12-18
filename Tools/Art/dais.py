"""An enamel dhol-shaped platform with a woven border and a rangoli of ice."""
from sculpt import *
navy='102642';blue='134663';deep='116384';mat='197c92';snow='daffff';sea='44acb5'
gold=gloss('f9ad40',151);light='ffdf8f';coral='ea4938';rasp='a12446'
def p(a,r,y=0):return (r*sin(a),y,r*cos(a))
def ring():
    m=Model('Akhada')
    def flange(radius,y,h,c,bevel=.018):
        m.band(0,y,0,radius,radius,h,c,80,bevel)
    def circle(radius,width,y,c,n=80):
        for i in range(n):
            a=i*TAU/n;b=(i+1)*TAU/n
            m.face([p(a,radius-width,y),p(a,radius,y),p(b,radius,y),p(b,radius-width,y)],c,(0,1,0))
    def petal(a,r,y,length,width,c,curve=0):
        side=width/r
        m.face([p(a,r-length,y),p(a-side,r,y),p(a+curve,r+length,y),p(a+side,r,y)],c,(0,1,0))
    flange(3.54,-.318,.124,navy,.045)
    flange(3.6,-.27,.065,gold)
    flange(3.565,-.159,.215,rasp,.025)
    flange(3.61,-.085,.071,gold)
    flange(3.595,-.04,.08,blue,.031)
    flange(3.435,-.021,.043,'196880',.018)
    # Dhol lacing and pennant borders.
    for i in range(64):
        a=TAU*i/64;b=TAU*(i+1)/64
        m.tube([p(a,3.569,-.246 if i%2 else -.09),p(b,3.569,-.09 if i%2 else -.246)],.022,light,6)
        if i%2:m.oval(p(a,3.573,-.216),(.049,.051,.049),gold,n=7,m=5)
    circle(3.579,.043,.002,gold)
    circle(3.502,.014,.002,light)
    circle(3.41,.208,.001,navy)
    circle(3.424,.023,.003,sea)
    circle(3.205,.038,.003,gold)
    circle(3.127,.014,.003,'8cd6d3')
    circle(2.97,.014,.003,'71c2c6')
    for i in range(96):
        a=TAU*i/96
        petal(a,3.305,.004,.081,.082,coral if i%2 else light)
        if i%2==0:petal(a,3.304,.006,.033,.034,navy)
        if i%3==0:petal(a,3.047,.005,.047,.035,'a4e1d5')
    # An etched blue central medallion. Passages of plain mat leave the
    # fighters and the tactical overlays readable even in a close camera.
    circle(1.47,.026,.002,'429eab')
    circle(1.392,.024,.002,'4cabb4')
    circle(1.355,.285,.001,'19718a')
    circle(1.106,.021,.003,sea)
    for i in range(24):
        a=TAU*i/24
        petal(a,1.233,.003,.112,.096,'40a0ae' if i%2 else '2a8b9c')
        if i%2==0:
            petal(a,1.625,.002,.111,.056,'3796a4')
            petal(a,2.781,.002,.062,.054,'51aeb3')
    for i in range(6):
        a=TAU*i/6
        petal(a,.529,.004,.503,.077,'65bdc0')
        petal(a+pi/6,.492,.004,.235,.072,sea)
        for s in (-1,1):
            m.face([p(a,.558,.005),p(a+.035*s,.482,.005),p(a+.245*s,.715,.005),p(a+.244*s,.795,.005)],
                   '6ec1bf',(0,1,0))
    m.star((0,.006,0),.312,'9eded0',6,.002,0,True)
    m.star((0,.009,0),.201,mat,6,.002,0,True)
    # Low mooring posts stay below the wrestlers' knees. Rope arcs follow
    # the rim so the camera can move all around the playing surface.
    for i in range(8):
        a=TAU*(i+.5)/8;x,_,z=p(a,3.615)
        m.band(x,-.075,z,.152,.152,.361,navy,12,.03)
        m.band(x,.091,z,.15,.15,.075,gold,12,.02)
        m.band(x,.156,z,.113,.113,.103,coral if i%2 else deep,12,.017)
        m.band(x,.213,z,.132,.132,.041,gold,12,.012)
        m.oval((x,.248,z),(.127,.064,.127),snow,n=11,m=6)
        for h,c,r in ((.1,light,.022),(.015,coral,.027)):
            m.tube([p(a+j*TAU/80,3.613,h-.031*sin(pi*j/10)) for j in range(11)],r,c,6)
        for k in range(3):
            b=a+(.3+k*.2)*TAU/8;cx,_,cz=p(b,3.582)
            m.oval((cx,.036,cz),(.082,.058,.086),'caeef2',n=8,m=5)
    # Stadium pods. Guests stand outside the attack and camera sight lines.
    for i in range(16):
        a=TAU*i/16
        x,_,z=p(a,3.982)
        m.band(x,-.23,z,.405,.405,.291,navy,14,.052)
        m.band(x,-.131,z,.423,.423,.099,gold if i%4==0 else deep,14)
        m.band(x,-.069,z,.441,.441,.094,'bce9eb',14,.036)
        m.band(x,-.034,z,.383,.383,.059,snow,14,.025)
    return m
def trophy():
    m=Model('Trophy')
    m.band(0,.086,0,.344,.344,.17,navy,20,.036)
    m.band(0,.165,0,.351,.351,.058,gold,20)
    m.band(0,.228,0,.263,.263,.118,rasp,18)
    m.band(0,.292,0,.271,.271,.032,light,18)
    m.loft([(.28,.162,.162,0,0),(.401,.068,.068,0,0),(.518,.084,.084,0,0),
        (.589,.251,.251,0,0),(.724,.368,.368,0,0),(.993,.398,.398,0,0)],gold,24)
    for y,r in ((.411,.098),(.642,.317),(.96,.415),(.997,.422)):
        m.hoop((0,y,0),r,.029,gloss('ffdf70',220),n=20,sides=7)
    for s in (-1,1):
        m.tube([(.369*s,.91,0),(.552*s,.955,0),(.633*s,.827,0),(.542*s,.671,0),(.241*s,.58,0)],
               [.056,.046,.049,.034,.046],gold,9,3)
    m.oval((0,.996,0),(.383,.122,.384),snow,n=20,m=9)
    m.star((0,1.21,0),.357,gold,5,.071,pi/2)
    m.star((0,1.212,.071),.19,coral,5,.025,pi/2)
    m.star((0,.817,.411),.145,rasp,6,.026,0)
    return m
def pieces():return [ring(),trophy()]
