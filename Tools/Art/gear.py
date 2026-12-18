"""Three snow-sport props. Their origin is the mitten grip, +Y toward the tip."""
from sculpt import *

grip='253451'; shade='355ca3'; gold=gloss('ffb533',110)
ice='77dcfb'; edge='f5fbff'; cool='3694de'

def handle(m,start,end,r=.047):
    m.band(0,(start+end)/2,0,r,r,end-start,grip,12,.015)
    for y in (start,end):m.band(0,y,0,r*1.26,r*1.26,.051,gold,12,.012)
    m.oval((0,start-.033,0),(r*1.01,.028,r*1.01),grip,n=10,m=5)

def facet(m,rows):
    # Blade cross sections go from spine to cutting edge in local XY.
    for a,b in zip(rows,rows[1:]):
        def profile(s,z):
            x1,y1,x2,y2,w=s
            return [(x1,y1,w*z),(.34*x1+.66*x2,.34*y1+.66*y2,w*z),(x2,y2,0)]
        for face in (-1,1):
            start=profile(a,face);end=profile(b,face)
            for i,c in enumerate((ice,edge)):
                m.face([start[i],start[i+1],end[i+1],end[i]],c,(0,0,face))
        u=profile(a,1)[0];v=profile(b,1)[0]
        m.face([u,v,profile(b,-1)[0],profile(a,-1)[0]],cool,(u[1]-v[1],v[0]-u[0],0))
    for row in (rows[0],rows[-1]):
        m.face(profile(row,1)+profile(row,-1)[1::-1],cool,
               (0,-1 if row==rows[0] else 1,0))

def katana():
    m=Model('Katana')
    handle(m,-.238,.208,.051)
    m.band(0,.205,0,.156,.112,.053,gold,16,.016)
    m.band(0,.242,0,.065,.052,.064,grip,12)
    rows=[]
    for i in range(12):
        u=i/11;y=.245+u*.731;x=-.108*u*u
        rows.append((x-.067,y,x+.064,y,.042-u*.012))
    rows.extend([(-.185,1.048,-.088,1.05,.021),(-.189,1.118,-.169,1.112,.008)])
    facet(m,rows)
    return m

def scythe():
    m=Model('Scythe')
    handle(m,-.421,.867,.046)
    m.band(0,.612,0,.052,.052,.316,shade,12)
    facet(m,[(-.10,1.066,-.082,.851,.04),(.122,1.098,.142,.867,.046),
        (.326,1.059,.304,.846,.042),(.513,.964,.448,.791,.04),
        (.674,.8,.597,.704,.033),(.797,.588,.735,.548,.02),
        (.836,.408,.817,.406,.006)])
    m.oval((0,.967,0),(.131,.139,.077),grip,n=14,m=9)
    for s in (-1,1):m.oval((0,.967,.064*s),(.077,.078,.032),gold,n=12,m=7)
    return m

def spear():
    m=Model('Spear')
    handle(m,-.58,1.018,.042)
    m.band(0,.88,0,.051,.051,.221,shade,12)
    m.band(0,1.005,0,.083,.083,.075,gold,12,.016)
    # A rounded rhombus in two tones.
    for s in (-1,1):
        for j in (-1,1):
            m.face([(0,.994,0),(.136*s,1.156,0),(0,1.175,.06*j)],cool,(s*.28,-.47,j))
            m.face([(.136*s,1.156,0),(0,1.543,0),(0,1.175,.06*j)],
                   edge if j==s else ice,(s*.59,.2,j))
    m.oval((0,1.531,0),(.015,.023,.015),edge,n=8,m=5)
    return m

def weapons():return [katana(),scythe(),spear()]
