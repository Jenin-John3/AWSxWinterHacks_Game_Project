// Winter Akhada — Team Heisenet. The Android player, desktop client and
// WebAssembly referee compile this same fixed-step simulation. No system clock,
// heap, input history or platform RNG. One active ring per instance.
#if defined(_WIN32)
#define API extern "C" __declspec(dllexport)
#else
#define API extern "C" __attribute__((visibility("default")))
#endif

namespace Akhada {
constexpr int Hz=60, Bell=75*Hz, Overtime=10*Hz;
constexpr float Radius=3.0f, Spacing=1.01f, Dt=1.0f/Hz;
enum Move { Free, Punch, Kick, Grab, Slam, Hold, Held, Launch, Thrown,
            Hit, Down, Rise, Guard, Block, Break, Finish, Finished, Win, Lose, Draw };
enum Event { None, Connect, Boot, Catch, Crash, Tumble, Escape, Parry, Miss, Knockout, Burst, Counter };
enum Gear { Fists, Katana, Scythe, Spear };
// A style replaces only strikes 1 and 2. Wrestling, guard and the escape
// window have identical rules for all three. Distances are local mat units.
struct Strike {
    int energy,wind,total,damage,combo,stun;
    float reach,arc,force;
};
static constexpr Strike strikes[4][2]={
    {{11,8,24,5,7,12,1.47f,.43f,1.22f},{19,15,37,10,16,18,1.84f,.43f,4.60f}},
    {{13,7,23,5,6,10,1.56f,.57f,1.25f},{20,15,38,10,15,18,1.81f,.46f,4.30f}},
    {{15,11,31,6,8,14,1.78f,.12f,1.74f},{25,19,46,13,18,23,2.00f,-.04f,5.00f}},
    {{14,10,30,7,8,12,2.06f,.87f,2.23f},{23,18,43,12,17,18,2.31f,.88f,5.38f}}
};
struct Vector {
    float x,z;
    Vector operator+(Vector a)const{return {x+a.x,z+a.z};}
    Vector operator-(Vector a)const{return {x-a.x,z-a.z};}
    Vector operator*(float s)const{return {x*s,z*s};}
    float dot(Vector a)const{return x*a.x+z*a.z;}
    float size()const{return __builtin_sqrtf(dot(*this));}
    Vector unit()const{float d=size(); return d>0.00001f? *this*(1.0f/d):Vector{0,0};}
    Vector limit(float cap)const{return dot(*this)>cap*cap?unit()*cap:*this;}
};
static float clamp(float v,float lo,float hi){return v<lo?lo:v>hi?hi:v;}
struct Input { Vector dir; int button; };
struct Fighter {
    Vector pos,vel,face;
    float health,energy;
    int gear,state,age,length,combo,comboExpiry,queued,ttl,chain,hits,damage,streak;
    int event,serial,impact,immune,regenDelay,guardDelay,lastMove,repeat,aiNext,aiDecision;
    bool warm,ice,pressed;
    // A second deliberate flick can close space. No invulnerability or hit
    // authority is added. The server derives the gesture from normal controls.
    Vector flick;
    int flickUntil,rushUntil,rushReady,riposteUntil;
    void act(int m,int ticks){
        state=m; age=0; length=ticks;
        if(m!=Free && m!=Guard){queued=0;ttl=0;}
    }
    void sound(int e,int power=0){event=e; serial++;impact=power;}
    void spend(float n){energy=clamp(energy-n,0,100);regenDelay=28;}
    bool mobile()const{return state==Free || state==Guard;}
    bool vulnerable()const{
        return !immune && (mobile() || (state>=Punch && state<=Slam) || state==Hit || state==Block);
    }
};
static Fighter f[2];
static int tick, verdict, sudden;
static unsigned randomState;
static int firstHeat;
static Vector heat, ice[2];
static float frost;
static float out[64];

// A single fixed landing point for the entire audience. The referee samples
// the fighter's feet at launch. A ball cannot follow a moving player.
// All deadlines use the bout clock, so a pause also freezes the flight.
constexpr int Flight=54, Patch=120;
constexpr float SnowRadius=.94f;
struct Crowd {
    int at,target,hit,ready[2],charge,hotUntil;
    Vector spot;
    bool canThrow(int i)const {
        return i>=0 && i<2 && tick>=ready[i] && tick<Bell-Flight && !verdict;
    }
    bool covered()const {
        return at>0 && tick>=at+Flight && tick<at+Flight+Patch;
    }
    float warmth()const{return tick<hotUntil?1.12f:.84f;}
};
static Crowd crowd;
static float weather[13];
static void landSnow(){
    auto& p=f[crowd.target];
    if((p.pos-crowd.spot).size()>SnowRadius)crowd.hit=2;       // stepped away
    else if(p.warm)crowd.hit=4;                              // melted by chai
    else if(!p.vulnerable() || p.state==Guard || p.state==Block || p.state==Hit)crowd.hit=3;
    else {
        // A lighter recovery cost than a strike. Never shorten an existing
        // attack's own recovery or penalise the defender twice.
        p.energy=clamp(p.energy-6,0,100);
        if(p.regenDelay<8)p.regenDelay=8;
        crowd.hit=1;
    }
}
static unsigned rnd(unsigned n){
    randomState^=randomState<<13; randomState^=randomState>>17; randomState^=randomState<<5;
    return randomState%n;
}
static Vector separation(int i){
    Vector d=f[1-i].pos-f[i].pos;
    return d.size()>.00001f ? d.unit():Vector{i? -1.f:1.f,0};
}
static void climate(){
    // The chai brazier moves a quarter turn every 12.5 s. Its next stop
    // is signalled on the mat by the client.
    const Vector stops[4]={{0,2.12f},{2.12f,0},{0,-2.12f},{-2.12f,0}};
    heat=stops[(firstHeat+tick/750)%4];
    frost=clamp(.32f+tick*.000268f,.32f,1.52f);
    if(tick>=Bell-15*Hz) frost+=.36f;
    ice[0]={-1.01f,-.89f};ice[1]={1.01f,.89f};
    for(auto& p:f){
        p.warm=(p.pos-heat).size()<crowd.warmth();
        p.ice=!p.warm && ((p.pos-ice[0]).size()<frost || (p.pos-ice[1]).size()<frost ||
            (crowd.covered() && (p.pos-crowd.spot).size()<=SnowRadius));
    }
}
static void expose(){
    out[0]=float(tick);out[1]=float(verdict);
    out[2]=float(Bell+sudden*Overtime-tick);out[3]=float(sudden);
    out[4]=heat.x;out[5]=heat.z;out[6]=frost;out[7]=float(750-tick%750);
    for(int i=0;i<2;i++){
        const Fighter& p=f[i];
        float *s=out+8+i*24;
        s[0]=p.pos.x;s[1]=p.pos.z;s[2]=p.vel.x;s[3]=p.vel.z;
        s[4]=p.face.x;s[5]=p.face.z;s[6]=p.health;s[7]=p.energy;
        s[8]=float(p.state);s[9]=float(p.age);s[10]=float(p.length);
        s[11]=float(p.combo);s[12]=float(p.event);s[13]=float(p.serial);
        s[14]=float(p.impact);s[15]=p.warm?1:0;s[16]=p.ice?1:0;s[17]=float(p.hits);
        s[18]=float(p.damage);s[19]=float(p.chain);s[20]=float(p.immune);s[21]=float(p.streak);
        s[22]=float(p.lastMove);s[23]=float(p.repeat);
    }
    out[56]=ice[0].x;out[57]=ice[0].z;out[58]=ice[1].x;out[59]=ice[1].z;
    out[60]=float(Hz);out[61]=float(Bell);out[62]=Radius;out[63]=Spacing;
}
static Input bot(int side,bool easy){
    Fighter& p=f[side];const Fighter& other=f[1-side];
    int &aiNext=p.aiNext,&aiDecision=p.aiDecision;
    Vector to=separation(side);
    float d=(other.pos-p.pos).size();
    int button=0;
    if(tick>=aiNext){
        aiDecision=int(rnd(100));
        aiNext=tick+11+int(rnd(16))+(easy?20:0);
        if(p.state==Held && p.age>6 && aiDecision<40) button=3;
        else if(p.state==Hold && p.age>9) button=p.energy>=20 && aiDecision<70?4:2;
        else if(p.mobile() && d<(p.gear?strikes[p.gear][1].reach-.04f:1.78f) && p.energy>12){
            if(d>strikes[p.gear][0].reach)button=aiDecision<72?2:0;
            else if(p.gear && d>1.42f)button=aiDecision<72?1:2;
            else if(other.state==Guard || other.state==Block)button=3;
            else if(p.combo>=2)button=2;
            else button=aiDecision<40?1:aiDecision<59?2:aiDecision<80?3:aiDecision<92?4:0;
        }
    }
    // A warm-up partner still obeys the same move set and health values.
    // Give the learner time to read a stance and counter before another jab.
    if(easy && (aiDecision>=72 || p.state==Held))button=0;
    if(p.energy<26 && d>1.45f)return {(heat-p.pos).unit()*.72f,button};
    if(other.state==Slam && other.age>9 && aiDecision<62)return {to*(-.77f),button};
    if(p.energy<22 || (d<1.55f && aiDecision>=82))return {to*(-.66f),button};
    if(p.gear==Spear && d<1.37f && aiDecision%3==0)return {to*(-.69f),button};
    Vector orbit=Vector{-to.z,to.x}*((aiDecision&1)?.22f:-.22f);
    return {d>1.17f? (to+orbit).unit()*(d>2.4f?.96f:.65f):orbit,button};
}
static void endMove(Fighter& p){
    if(++p.age < p.length || p.mobile())return;
    switch(p.state){
    case Down: p.act(Rise,22);p.immune=32;break;
    case Rise: p.act(Free,0);break;
    case Hold:case Held: p.act(Break,17);p.vel=p.face*-2.1f;break;
    case Thrown:case Finished: p.act(Down,32);break;
    default: p.act(Free,0);break;
    }
}
static void footwork(Fighter& p,Vector dir){
    const float amount=dir.size();
    if(amount<.23f)p.pressed=false;
    if(amount>.79f && !p.pressed){
        p.pressed=true;
        const Vector axis=dir.unit();
        if(p.flickUntil>=tick && p.flick.dot(axis)>.76f && tick>=p.rushReady && p.energy>=12){
            p.flickUntil=0;p.rushUntil=tick+8;p.rushReady=tick+70;
            p.flick=axis;p.spend(12);p.sound(Burst);
        }else if(tick>=p.rushReady){p.flickUntil=tick+18;p.flick=axis;}
    }
    const bool burst=tick<p.rushUntil;
    const bool back=!burst && dir.dot(p.face)<-.46f && !p.guardDelay && p.energy>2;
    if(back && p.state!=Guard)p.act(Guard,0);
    if(!back && p.state==Guard)p.act(Free,0);
    const bool run=!back && amount>.82f && p.energy>5;
    const float speed=back?2.36f:run?4.28f:3.10f;
    const float gain=p.ice?(amount<.08f?.147f:.111f):(amount<.08f?.58f:.46f);
    if(burst)p.vel=p.flick*(p.ice?6.0f:6.65f);
    else p.vel=p.vel+(dir*speed-p.vel)*gain;
    if(run && !burst)p.energy-=2.8f*Dt;
}
static void move(Fighter& p,Input in){
    if(p.chain==5 && tick>p.riposteUntil)p.chain=0;
    if(!p.mobile()){p.flickUntil=p.rushUntil=0;p.pressed=in.dir.size()>.23f;}
    if(p.comboExpiry>0 && --p.comboExpiry==0){p.combo=0;p.chain=0;p.repeat=0;}
    if(p.immune>0)--p.immune;
    if(p.regenDelay>0)--p.regenDelay;
    if(p.guardDelay>0)--p.guardDelay;
    if(p.ttl>0 && --p.ttl==0)p.queued=0;
    if(in.button>=1 && in.button<=4 && (p.mobile() ||
        (p.state>=Punch && p.state<=Slam && p.length-p.age<=11) ||
        (p.state==Block && p.chain==5))){
        p.queued=in.button;p.ttl=13;
    }
    if(p.mobile()){
        Vector dir=in.dir.limit(1);
        footwork(p,dir);
        int m=p.queued;
        if(m){
            const int cost=m<=Kick?strikes[p.gear][m-1].energy:m==Grab?14:28;
            const int total=m<=Kick?strikes[p.gear][m-1].total:m==Grab?33:55;
            const float price=cost+(p.lastMove==m?clamp(p.repeat-1,0,4)*3:0);
            if(p.energy>=price){
                p.repeat=p.lastMove==m?p.repeat+1:1;
                p.lastMove=m;p.comboExpiry=68;
                p.spend(price);
                const bool counter=m==Punch && p.chain==5 && tick<=p.riposteUntil;
                p.chain=counter?6:0;
                p.act(m,total);
                p.vel=p.vel*.31f+p.face*(counter?2.63f:m==Punch?1.85f:m==Slam?1.52f:1.27f);
            }else p.queued=0;
        }
    }else if(p.state==Hold || p.state==Held || p.state==Launch || p.state==Finish){
        p.vel={0,0};
    }else {
        p.vel=p.vel*(p.state==Thrown || p.state==Finished?.968f:p.ice?.928f:.861f);
    }
    if(p.warm || (!p.regenDelay && (p.mobile() || p.state==Rise || p.state==Down))){
        p.energy+=Dt*((p.regenDelay?0.f:12.f)+(p.warm?22.f:0.f));
    }
    p.energy=clamp(p.energy,0,100);
    p.pos=(p.pos+p.vel*Dt).limit(Radius);
}
static void collide(){
    // Correct once along the line between both centres. Project away from
    // the boundary as a pair to keep even edge grabs from overlapping.
    Vector n=separation(0);
    float d=(f[1].pos-f[0].pos).size();
    if(d<Spacing){
        Vector mid=(f[0].pos+f[1].pos)*.5f;
        float h=Spacing*.5f;
        float a=mid.dot(n);Vector t=mid-n*a;
        t=t.limit(__builtin_sqrtf(Radius*Radius-h*h));
        float maxA=clamp(__builtin_sqrtf(clamp(Radius*Radius-t.dot(t),0,9))-h,0,Radius);
        mid=t+n*clamp(a,-maxA,maxA);
        f[0].pos=mid-n*h;f[1].pos=mid+n*h;
    }
    for(int i=0;i<2;i++){
        Fighter& p=f[i];
        if(p.pos.size()>=Radius-.001f){
            Vector edge=p.pos.unit();
            float force=p.vel.dot(edge);
            if(force>0)p.vel=p.vel-edge*(force*1.28f);
        }
        if(p.mobile() || p.state==Hit || p.state==Hold || p.state==Held || p.state==Rise)
            p.face=separation(i);
    }
}
static void damage(Fighter& a,Fighter& b,int amount,float force,int recoil,int event){
    int hp=(int)b.health;
    if(amount>hp)amount=hp;
    b.health-=float(amount);a.damage+=amount;
    if(amount>0){a.hits++;a.streak++;b.streak=0;}
    b.sound(b.health<=0?Knockout:event,amount);
    b.vel=a.face*force;
    if(recoil>0 && recoil<30)b.act(Hit,recoil);
    if(recoil>=30)b.act(Down,recoil);
    b.combo=0;b.chain=0;
    b.guardDelay=10;
}
static void clinch(Input *in){
    for(int i=0;i<2;i++){
        Fighter &a=f[i],&b=f[1-i];
        if(a.state==Hold){
            int counter=in[1-i].button;
            if(counter==Grab && a.age>=4 && a.age<=20 && b.energy>=9){
                b.spend(9); b.sound(Escape);b.immune=16;
                a.act(Break,26);b.act(Break,15);a.vel=a.face*-4;b.vel=b.face*-3;
                return;
            }
            if(in[i].button==Slam || in[i].button==Kick || in[i].button==Punch)
                a.queued=in[i].button;
            if(a.age>=14 && a.queued){
                bool heavy=a.queued==Slam && a.energy>=20;
                bool finish=heavy && b.health<=30;
                a.spend(heavy?20:6);
                a.act(finish?Finish:Launch,finish?62:45);
                b.act(finish?Finished:Thrown,finish?48:34);
                a.chain=heavy?4:2;
                return;
            }
        }else if(a.state==Launch || a.state==Finish){
            bool special=a.state==Finish;
            if(a.age==(special?39:26) && (b.state==Thrown || b.state==Finished)){
                damage(a,b,special?30:a.chain==4?21:12,a.chain==4?2.8f:5.5f,0,a.chain==4?Crash:Tumble);
                a.combo=0;
            }
        }
    }
}
struct Contact {int m,combo; bool hit,guard,inside;};
static Contact check(int i){
    Fighter& p=f[i];Fighter& target=f[1-i];
    int m=p.state;
    if(m<Punch || m>Slam)return {};
    const Strike* strike=m<=Kick?&strikes[p.gear][m-1]:nullptr;
    if(p.age!=(strike?strike->wind:m==Grab?12:26))return {};
    float reach=strike?strike->reach:m==Grab?1.32f:1.49f;
    float d=(target.pos-p.pos).size();
    // A parried attacker is open only to the earned return strike during
    // their stagger. Other breaks and get-up immunity stay protected.
    const bool riposte=m==Punch && p.chain==6 && target.state==Break && !target.immune;
    bool ok=(target.vulnerable() || riposte) && d<=reach && p.face.dot(separation(i))>(strike?strike->arc:.43f);
    if(!ok){
        p.sound(Miss);p.combo=0;p.chain=0;
        return {};
    }
    return {m,p.combo,true,m!=Grab && target.state==Guard && target.energy>=9,p.gear==Spear && d<1.37f};
}
static void resolve(int i, Contact c){
    if(!c.hit)return;
    Fighter& p=f[i];Fighter& target=f[1-i];
    if(c.guard){
        bool perfect=target.age<=11;
        target.spend(perfect?4:c.m==Slam?18:9);
        target.act(Block,perfect?6:12);
        target.vel=p.face*(perfect?.7f:1.9f);target.sound(Parry);
        p.vel=p.face*-2.0f;p.combo=0;
        p.chain=0;
        if(perfect){
            p.act(Break,23);
            target.riposteUntil=tick+36;target.chain=5;
            target.comboExpiry=37;
        }
    }else if(c.m==Grab){
        p.act(Hold,56);target.act(Held,56);target.sound(Catch);target.chain=0;
        p.face=separation(i);target.face=p.face*-1;
        p.vel={0,0};target.vel={0,0};
    }else if(c.m==Punch){
        const Strike& s=strikes[p.gear][0];
        p.combo=c.combo>=2?1:c.combo+1;
        p.comboExpiry=53;
        int power=p.combo==2?s.combo:s.damage;
        if(c.inside)power-=2;
        if(p.repeat>=3)power=power*3/5;
        const bool counter=p.chain==6;
        if(counter){power+=3;p.chain=0;}
        damage(p,target,power,counter?3.55f:s.force,s.stun,counter?Counter:Connect);
    }else if(c.m==Kick){
        const Strike& s=strikes[p.gear][1];
        bool chain=c.combo>=2;
        int power=chain?s.combo:s.damage;
        if(c.inside)power-=4;
        if(!chain && p.repeat>=3)power=power*3/5;
        damage(p,target,power,chain?7:s.force,chain?31:s.stun,Boot);
        p.chain=chain?3:0;p.combo=0;p.comboExpiry=46;
    }else{
        damage(p,target,p.repeat>=3?10:16,4.6f,37,Crash);
        p.combo=0;
    }
}
static void fight(){
    Contact a=check(0),b=check(1);
    if(a.hit && b.hit){
        // Simultaneous holds break. A strike counters a grab. Simultaneous
        // strikes trade, so client order never wins a contested contact.
        if(a.m==Grab && b.m==Grab){
            for(auto& p:f){p.act(Break,19);p.vel=p.face*-3;p.sound(Escape);}
            return;
        }
        if(a.m==Grab)a.hit=false;
        if(b.m==Grab)b.hit=false;
    }
    resolve(0,a);resolve(1,b);
}
static void judge(){
    if(tick==Bell && f[0].health==f[1].health && f[0].health>0)sudden=1;
    if(f[0].health<=0 || f[1].health<=0 || tick>=Bell+sudden*Overtime ||
       (sudden && f[0].health!=f[1].health)){
        verdict=f[0].health>f[1].health?1:f[0].health<f[1].health?2:3;
        for(int i=0;i<2;i++){
            f[i].act(verdict==3?Draw:verdict==i+1?Win:Lose,0);f[i].vel={0,0};
        }
    }
}
}
API const float* ak_data(){return Akhada::out;}
// Only the room server calls these audience actions. Practice remains a
// two-corner game. Keep the established 64-float combat snapshot unchanged.
API int ak_snow(int target){
    using namespace Akhada;
    if(!crowd.canThrow(target))return 0;
    crowd.at=tick;crowd.target=target;crowd.hit=0;crowd.spot=f[target].pos;
    crowd.ready[target]=tick+12*Hz;
    crowd.ready[1-target]=tick+7*Hz;
    return 1;
}
API void ak_cheer(){
    using namespace Akhada;
    if(verdict || tick<crowd.hotUntil || tick>=Bell)return;
    if(++crowd.charge==3){
        crowd.charge=0;crowd.hotUntil=tick+4*Hz;
    }
}
API const float* ak_weather(){
    using namespace Akhada;
    weather[0]=float(crowd.at);weather[1]=float(crowd.target);
    weather[2]=crowd.spot.x;weather[3]=crowd.spot.z;weather[4]=float(crowd.hit);
    weather[5]=float(crowd.ready[0]);weather[6]=float(crowd.ready[1]);
    weather[7]=float(crowd.charge);weather[8]=float(crowd.hotUntil);
    weather[9]=crowd.warmth();weather[10]=float(Flight);
    weather[11]=SnowRadius;weather[12]=float(Patch);
    return weather;
}
API void ak_init(unsigned seed){
    using namespace Akhada;
    tick=verdict=sudden=0;randomState=seed?seed:6103;
    crowd=Crowd{};crowd.ready[0]=crowd.ready[1]=Hz;
    firstHeat=int(rnd(2))*2;
    for(int i=0;i<2;i++){
        Fighter& p=f[i];p=Fighter{};
        p.pos={i?1.52f:-1.52f,0};p.face={i?-1.f:1.f,0};p.health=100;p.energy=100;
    }
    climate();expose();
}
API int ak_gear(int a,int b){
    using namespace Akhada;
    if(tick || a<Fists || b<Fists || a>Spear || b>Spear || ((a==Fists)!=(b==Fists)))return 0;
    f[0].gear=a;f[1].gear=b;
    return 1;
}
API void ak_step(float ax,float az,int ab,float bx,float bz,int bb,int cpu){
    using namespace Akhada;
    if(verdict)return;
    ++tick;
    Input in[2]={{{ax,az},ab},{{bx,bz},bb}};
    if(cpu&1)in[0]=bot(0,(cpu&4)!=0);
    if(cpu&2)in[1]=bot(1,(cpu&4)!=0);
    for(auto& p:f)endMove(p);
    climate();
    for(int i=0;i<2;i++)move(f[i],in[i]);
    collide();clinch(in);fight();judge();
    // Resolve after both inputs. No interruption to an escape, hit recovery,
    // a throw or a finishing move. Snow never awards damage or a victory.
    if(!verdict && crowd.at && tick==crowd.at+Flight){
        climate();landSnow();
    }
    expose();
}
