"""Original Heisenet score and foley. Everything starts as oscillators and noise."""
from pathlib import Path
import argparse
import math
import subprocess
import numpy as np
from scipy import signal
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'Game/Assets/Resources/Sound'
STUDIO = ROOT / 'Builds/Studio/Sound'
ASSETS.mkdir(exist_ok=True, parents=True)
STUDIO.mkdir(exist_ok=True, parents=True)
RATE = 48000
PULSE = 6400  # a sixteenth note, 112.5 bpm
TAU = 2 * math.pi
rng = np.random.default_rng(19770206)
sin, exp = np.sin, np.exp

def axis(seconds):
    return np.arange(int(seconds * RATE)) / RATE

def noise(t, low, high, order=2):
    z = rng.normal(0, 1, len(t))
    sos = signal.butter(order, (low, high), 'bandpass', fs=RATE, output='sos')
    y = signal.sosfilt(sos, z)
    return y / max(.001, y.std())

def sweep(t, start, end, speed):
    return TAU * (t * end + (start-end) * speed * (1-exp(-t/speed)))

def env(t, attack, decay):
    return (1-exp(-t/attack))*exp(-t/decay)

def tone(key):
    return 440*2**((key-69)/12)

def ring(t, f, components, decay, stretch=.0001):
    out = np.zeros_like(t)
    for j,(ratio,amp) in enumerate(components):
        hz = f*ratio*(1+stretch*j*j)
        if hz > 17700:
            continue
        phase = TAU*hz*t + rng.uniform(-.09,.09)
        out += amp*sin(phase)*exp(-t*(1+.3*j)/decay)
    return out

def mix(track, hit, at, gain, pan=0, wrap=False):
    index = int(at)
    length = min(len(track),len(hit))
    if not length:
        return
    hit = hit[:length]*gain
    if track.ndim==2 and hit.ndim==1:
        hit = np.column_stack((hit*math.sqrt(1-pan),hit*math.sqrt(1+pan)))
    if wrap:
        index %= len(track)
    if index>=len(track):
        return
    k = min(length, len(track)-index)
    track[index:index+k] += hit[:k]
    if wrap and k<length:
        track[:length-k] += hit[k:]

def space(samples,room=.21,tail=.41,loop=False):
    # Compute all room reflections, with an increasingly diffuse high cut.
    t = axis(tail)
    ir = noise(t,150,5650)*exp(-6*t/tail)*np.minimum(1,t/.018)
    ir *= .32/max(1,np.linalg.norm(ir))
    for i,ms in enumerate([9.6,14,21.5,29,41.7,59,82,101]):
        ir[int(RATE*.001*ms)] += (.45 if i%3 else -.42)*(.77**i)
    y = signal.fftconvolve(samples,ir)
    if loop:
        y[:len(y)-len(samples)] += y[len(samples):]
    return samples+room*y[:len(samples)]

def chime(f,bright=1,dur=.49):
    t = axis(dur*3.4)
    modes=[(1,1),(2.682,.29*bright),(5.32,.17*bright),(7.84,.08),(10.56,.043)]
    y = ring(t,f,modes,dur,.0006)*(1-exp(-t/.002))
    y += noise(t,2000,8900)*env(t,.0004,.005)*.076
    return y

def tabla(hz=151,small=False):
    t=axis(.54)
    phi=sweep(t,hz*1.9,hz,.024)
    modes=(1,1.98,3.05,4.07,5.18,6.45) if small else (1,1.53,2.04,2.69,3.19)
    y=sum(sin(phi*r)*env(t,.00054,.129/(1+.47*i))*(.63**i) for i,r in enumerate(modes))
    y+=noise(t,410,5900)*env(t,.0006,.023)*(.183 if small else .088)
    y+=noise(t,45,195)*env(t,.002,.086)*.114
    return np.tanh(y*1.36)

def clap():
    t=axis(.34)
    y=np.zeros_like(t)
    for offset in (0,.0067,.015,.019,.021):
        v=env(t,.0008,.023)
        y+=np.roll(v*noise(t,730,6350),int(offset*RATE))*.39
    y+=noise(t,1950,8700)*env(t,.005,.054)*.3
    return np.tanh(1.5*y)

def jingle():
    t=axis(.18)
    z=noise(t,3210,13100)*env(t,.0021,.034)*.41
    for _ in range(12):
        z+=sin(TAU*rng.uniform(3570,9360)*t)*env(t,.00062,rng.uniform(.024,.058))*.11
    return z

def string(f,duration,lilt=False):
    t=axis(duration+.42)
    phase=sweep(t,f*(.835 if lilt else 1.018),f,.016)+.064*sin(33*t)
    v=0
    for j in range(1,15):
        if f*j>14400:
            continue
        a=sin(j*math.pi*.247)*(.86**(j-1))/(j**.44)
        v+=a*sin(phase*j*(1+.00009*j*j))*exp(-t*(2.15+j*1.46))
    body=ring(t,f*.5,[(2,.31),(4.02,.06)],.28)
    y=(v+body)*(1-exp(-t/.003))+noise(t,930,6820)*env(t,.0004,.009)*.085
    return y*exp(-np.maximum(0,t-duration)*13)

def plonk(f,dur):
    t=axis(dur+.35)
    phase=sweep(t,1.25*f,f,.021)
    y=sin(phase)+.37*sin(phase*2)+.21*sin(phase*3+.06*sin(t*42))
    return np.tanh(y*1.31)*env(t,.005,.62)*exp(-np.maximum(t-dur,0)*23)

def pad(keys):
    t=axis(2.96)
    y=np.zeros_like(t)
    for key in keys:
        f=tone(key)
        v=TAU*f*t+.027*sin(23*t)
        y+=.28*sin(v)+.24*sin(v*1.004)+.12*sin(v*2)+.045*sin(3*v)
    return y*np.minimum(1,t/.21)*np.clip((2.92-t)/.82,0,1)

def master(x,target=-18):
    y=signal.sosfilt(signal.butter(2,32,btype='highpass',fs=RATE,output='sos'),x,axis=0)
    gain=10**(target/20)/max(.001,np.mean(y**2)**.5)
    return .889*np.tanh(y*gain/.889)

def save_score(name,bed):
    for c in (0,1):
        bed[:,c]=space(bed[:,c],.25 if name=='Dhol' else .45,.68,True)
    y=master(bed,-18.4 if name=='Dhol' else -19.1)
    # Retain exact loop length. Unity imports source PCM on demand.
    sf.write(STUDIO/(name+'.wav'),y,RATE,subtype='PCM_16')
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(STUDIO/(name+'.wav')),
                    '-c:a','libvorbis','-q:a','6',str(ASSETS/(name+'.ogg'))],check=True)
    print(name,len(y)/RATE,'seconds',sf.info(ASSETS/(name+'.ogg')).frames)

def score():
    global rng
    rng=np.random.default_rng(616232)
    bars=24
    bed=np.zeros((bars*PULSE*16,2))
    drums=np.zeros_like(bed)
    # D minor pentatonic call, a raised sixth in the answer, and an
    # eight-bar break before the main figure comes back.
    chords=[(38,53,57,64),(38,53,57,60),(36,52,55,62),(36,52,55,60),
            (31,50,55,59),(36,52,55,60),(38,53,57,64),(33,52,55,61)]
    riffs=[
        [(0,74),(3,77),(5,79),(6,81),(10,79),(12,77),(15,74)],
        [(0,72),(4,74),(7,77),(10,74)],
        [(0,67),(3,72),(6,76),(8,79),(11,76),(13,74)],
        [(0,72),(5,67),(7,69),(10,72)],
        [(0,71),(4,74),(6,79),(9,83),(12,81),(14,79)],
        [(0,76),(3,79),(6,76),(8,74),(12,72)],
        [(0,69),(3,72),(5,74),(8,77),(10,79),(11,77),(14,74)],
        [(1,69),(4,73),(7,76),(10,79),(12,73)]
    ]
    for bar in range(bars):
        def add(track, at, v, level, pan, early=0):
            swing=.052 if at%2 else 0
            j=(bar*16+at+swing)*PULSE+rng.normal(0,61)+early
            mix(track,v,j,level*rng.uniform(.94,1.05),pan,True)
        idx=bar%8
        bridge=8<=bar<16
        chord=chords[idx]
        add(bed,0,pad(chord[1:]),.19,-.15,-6300)
        for at,key in [(0,chord[0]),(4,chord[0]+12),(6,chord[0]+7),(10,chord[0]),(13,chord[0]+12)]:
            add(bed,at,plonk(tone(key),.13 if at%4 else .31),.46 if at%4==0 else .27,0)
        for j,(at,key) in enumerate(riffs[idx]):
            if bridge and j%2:
                continue
            if bar>=16 and j==1:
                key+=12
            if bridge:
                add(bed,at,chime(tone(key),.59,.33),.22,.18)
            else:
                add(bed,at,string(tone(key),.38 if j==0 else .18,j%3==1),.45 if at%4 else .53,.18)
                if j==0 or j==3:
                    add(bed,at,chime(tone(key+12),.55,.24),.13,-.37)
            if bar>=16 and at in (0,8):
                add(bed,at+1.5,string(tone(key-12),.28),.21,-.34)
        for j,at in enumerate([2,6,10,14]):
            key=chord[(j+idx)%3+1]+(12 if bridge else 0)
            add(bed,at,string(tone(key),.14),.23 if bridge else .134,-.54)
        for at in [0,6,8,10,14]:
            accent=at in (0,8)
            add(drums,at,tabla(84 if accent else 135),.98 if accent else .55,-.055)
        for at in ([3,4,7,11,12,15] if bar%4!=3 else [2,3,4,7,9,11,12,13,14,15]):
            add(drums,at,tabla(251 if at%4 else 313,True),.27 if at%4 else .5,.22)
        for at in (4,12):
            add(drums,at,clap(),.56,-.12)
        for at in range(16):
            if at%2==0 or rng.uniform()<.38:
                add(drums,at,jingle(),.23 if at%4==2 else .082,-.42 if at%2 else .37)
    for track,weight in [(bed,.135),(drums,.067)]:
        track+=np.roll(track[:,::-1],PULSE*3,axis=0)*weight
    save_score("SnowMarket",bed)
    save_score("Dhol",drums)

def impact(strength):
    t=axis(.65+strength*.33)
    low=sin(sweep(t,236,64-20*strength,.019))*env(t,.0016,.060+.045*strength)
    skin=noise(t,120,490,3)*env(t,.00075,.031+.021*strength)
    snap=noise(t,1470,8220)*env(t,.00037,.014)
    edge=noise(t,510,1620)*env(t,.00073,.029)
    return np.tanh((1.45*low+.48*skin+.29*snap+.36*edge)*1.22)

def frost():
    t=axis(.91)
    y=noise(t,700,10470)*env(t,.004,.093)*.23
    for i in range(45):
        f=rng.uniform(1370,6920)
        at=int(RATE*rng.exponential(.103))
        mix(y,chime(f,.33,.022+rng.random()*.06),at,.069+rng.uniform(0,.153))
    return y

def roar():
    t=axis(1.6)
    y=noise(t,320,1460)*.14+noise(t,1120,4200)*.047
    for _ in range(31):
        f=rng.uniform(124,330)
        p=sweep(t,f*.66,f,.213)
        amp=env(np.maximum(0,t-rng.uniform(0,.28)),.105,.53)
        p+=1.91*sin(rng.uniform(4,14)*t)
        y+=amp*(.11*sin(p)+.13*sin(p*2)+.082*sin(p*3)+.04*sin(p*4))
    for j in range(34):
        mix(y,clap(),rng.integers(int(RATE*1.14)),.082,rng.uniform(-.55,.55))
    return y*env(t,.067,.65)

def effects():
    global rng
    rng=np.random.default_rng(334901)
    rendered={}
    def fx(name,duration,parts,volume=.825,room=.21):
        t=axis(duration)
        y=np.zeros_like(t)
        for offset,hit,loud in parts:
            mix(y,hit,round(offset*RATE),loud)
        y=space(y,room,.39)
        y=signal.sosfilt(signal.butter(2,45,btype='highpass',fs=RATE,output='sos'),y)
        y*=np.clip((duration-t)/min(.1,duration*.24),0,1)
        y*=np.minimum(1,t/.00038)
        y=np.tanh(y*.87)
        y*=volume/np.max(np.abs(y))
        rendered[name]=y
        sf.write(ASSETS/(name+'.wav'),y,RATE,subtype='PCM_16')
    t=axis(.62)
    wood=ring(t,518,[(1,.5),(1.68,.29),(2.83,.14),(4.33,.06)],.045)
    wood+=noise(t,486,6110)*env(t,.00053,.007)*.21
    fx("Tap",.18,[(0,wood,1),(0.008,chime(923,.46,.054),.42)],.63,.09)
    fx("Pop",.41,[(0,wood,1),(.016,sin(sweep(t,391,835,.062))*env(t,.002,.046),.63)])
    fx("Tick",.22,[(0,tabla(323,True),.72),(0,chime(880,.6,.11),.59)],.61)
    fx("Error",.38,[(0,string(310,.15),1),(.1,string(232,.15),.74)],.68)
    fx("Catch",.34,[(0,clap(),.7),(.019,tabla(163),.68),(.03,wood,.51)])
    whoosh=noise(t,140,1900)*np.exp(-((t-.088)/.058)**2)*np.minimum(1,t/.07)
    whoosh+=noise(t,2760,8700)*np.exp(-((t-.109)/.039)**2)*.23
    fx("Swish",.28,[(0,whoosh,1)],.67)
    fx("Block",.43,[(0,wood,.58),(0,clap(),.38),(.008,chime(1182,1,.09),.44),(.012,impact(.3),.78)])
    fx("Punch",.39,[(0,impact(.19),1),(.006,clap(),.37),(.012,wood,.26)])
    fx("Kick",.55,[(0,impact(.59),1),(.014,clap(),.55),(.024,tabla(136),.49),(.01,whoosh,.19)])
    fx("Slam",.94,[(0,impact(1),1.16),(.026,tabla(81),.74),(.033,frost(),.83),(.107,impact(.84),.27)],.89,.49)
    bell=chime(678,1.08,.51)
    fx("Bell",1.21,[(0,bell,.91),(.118,bell,.73),(.001,chime(415,.69,.4),.43)],.73,.52)
    fx("Entry",1.39,[(0,tabla(82),.91),(.12,tabla(211,True),.6),(.24,tabla(124),.9),(.33,jingle(),.54),(.42,roar(),.56)],.79,.32)
    fx("Storm",1.62,[(0,whoosh,.41),(.17,frost(),1),(.169,impact(.39),.51),(.28,frost(),.59)],.77,.32)
    fx("Crowd",1.65,[(0,roar(),.87),(.073,clap(),.18),(.16,jingle(),.13)],.65,.34)
    fx("End",2.25,[(0,bell,.56),(.1,tabla(92),.67),(.21,roar(),.59)]+
       [(.134*i+.32,chime(tone(note),.68,.39),.53) for i,note in enumerate((62,65,69,72,74))],.74,.53)
    # Short, pitched ice-on-wood transients distinguish a glance, hook and jab.
    t=axis(.55)
    ice=ring(t,1340,[(1,.52),(1.68,.26),(2.63,.13),(4.11,.046)],.071)
    swath=noise(t,740,3960)*env(t,.025,.103)
    fx("Cut",.37,[(0,impact(.23),.82),(0,ice,.69),(.012,swath,.34),(.021,wood,.41)],.78)
    fx("Reap",.51,[(0,impact(.69),.91),(.007,ring(t,816,[(1,.56),(2.4,.22),(4.15,.17)],.146),.67),
                   (.013,swath,.46),(.073,clap(),.19)],.78)
    fx("Point",.41,[(0,impact(.41),.92),(.003,wood,.55),(.009,ice,.52),(.043,tabla(178,True),.25)],.79)
    # A soft compacted thump and scattered crystals have no steel or bell
    # transient. A separate two-note chai call comes from the same scale.
    t=axis(.48)
    powder=noise(t,190,3250)*env(t,.0007,.061)+noise(t,3200,9610)*env(t,.008,.094)*.34
    puff=sin(sweep(t,335,102,.032))*env(t,.001,.064)
    fx("Splat",.54,[(0,powder,.48),(.002,puff,.92),(.027,frost(),.47)],.77,.13)
    fx("Chai",.71,[(0,chime(tone(81),.48,.093),.61),(.114,chime(tone(86),.53,.18),.68)],.65,.25)
    demo=np.zeros((len(rendered)*2*RATE,))
    for i,(name,y) in enumerate(rendered.items()):
        mix(demo,y,i*2*RATE,1)
        print('%2ds'% (i*2),name,len(y)/RATE,'seconds')
    sf.write(STUDIO/'Effects.wav',demo,RATE,subtype='PCM_16')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--only',choices=['score','effects'])
    args=parser.parse_args()
    if args.only!='effects':
        score()
    if args.only!='score':
        effects()
