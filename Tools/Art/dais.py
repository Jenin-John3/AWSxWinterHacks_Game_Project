"""A soft snow bank around one clean competition line and a debossed frost mark."""
from sculpt import *
navy='18325b';snow='effbff';light='ffdf8f';coral='ea4938';rasp='a12446'
gold=gloss('f9ad40',151)

def p(a,r,y=0):return (r*sin(a),y,r*cos(a))
def ring():
    m=Model('Akhada')
    def base(r,y,h,c,bevel=.018):
        m.band(0,y,0,r,r,h,c,84,bevel)
    def stripe(radius,width,y,c):
        for i in range(84):
            a=i*TAU/84;b=(i+1)*TAU/84
            m.face([p(a,radius-width,y),p(a,radius,y),p(b,radius,y),p(b,radius-width,y)],c,(0,1,0))
    # The rim doubles as a continuous seat, below the level of play.
    base(4.11,-.267,.226,'30588c',.065)
    base(4.18,-.188,.125,'badfe9',.052)
    base(4.18,-.126,.095,snow,.043)
    base(3.60,-.094,.134,'2966a4',.047)
    base(3.53,-.046,.092,'317fac',.04)
    stripe(3.418,.061,.002,'c2edfa')
    # Tiny paired colour marks make a 180-degree reversal obvious.
    for side,c in [(-1,coral),(1,'194789')]:
        x=side*3.385
        m.face([(x-.092,.004,.35),(x+.092,.004,.35),(x+.092,.004,-.35),(x-.092,.004,-.35)],c,(0,1,0))
    # One restrained tone-on-tone snowflake.
    def mark(angle,u,v,r):
        s=sin(angle);c=cos(angle)
        def pt(x,z):return (s*z+c*x,.003,c*z-s*x)
        x,z=u;xx,zz=v
        d=max(.001,((xx-x)**2+(zz-z)**2)**.5)
        a=(zz-z)*r/d;b=(x-xx)*r/d
        m.face([pt(x-a,z-b),pt(x+a,z+b),pt(xx+a,zz+b),pt(xx-a,zz-b)],'519cc0',(0,1,0))
    for i in range(6):
        angle=TAU*i/6
        mark(angle,(0,0),(0,.893),.053)
        for side in (-1,1):mark(angle,(0,.495),(.228*side,.707),.047)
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
