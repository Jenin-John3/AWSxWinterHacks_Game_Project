using UnityEngine;
using static UnityEngine.Mathf;

namespace Brrcade
{
    public sealed partial class Wrestler
    {
        readonly Figure[] props=new Figure[4];
        int equipped;
        Quaternion grip;
        void Equip(int kit,bool mirror)
        {
            if(kit==equipped){
                if(kit!=0)Hand(mirror);
                return;
            }
            if(equipped!=0)props[equipped].Root.gameObject.SetActive(false);
            equipped=kit;
            if(kit==0)return;
            if(props[kit]==null){
                var tool=new Figure(Gear.Icons[kit],Figure["GloveL"]);
                props[kit]=tool;
                tool.Root.localPosition=new Vector3(0,.004f,.041f);
            }else props[kit].Root.gameObject.SetActive(true);
            Hand(mirror);
        }
        void Hand(bool mirror){
            var newHand=Figure[mirror?"GloveR":"GloveL"];
            var prop=props[equipped].Root;
            if(prop.parent!=newHand)prop.SetParent(newHand,false);
        }
        // The hand IK and blade motion meet on the referee's contact tick. A
        // strike keeps moving past it, then recovers for the rest of the move.
        void Armed(ref Stance s,int kit,Move move,float time,float age,float length,float gap,bool display,bool mirror=false)
        {
            bool strike=move==Move.Punch || move==Move.Kick;
            bool block=move==Move.Guard || move==Move.Block;
            bool show=move==Move.Free || strike || block || move==Move.Hit || move==Move.Break;
            Equip(show?kit:0,mirror);
            if(equipped==0)return;
            bool spear=kit==Gear.Spear,hook=kit==Gear.Scythe;
            float breath=Sin(time*3.2f);
            float azimuth=display?-52:-35;
            float pitch=(display?(spear?63:hook?72:57):(spear?46:hook?41:42))+breath*2;
            float twist=hook?(display?180:84):display?0:65;
            float recoil=move==Move.Hit || move==Move.Break?s.flinch:0;
            s.l=V(-.471f-.115f*recoil,(display?.908f:.812f)+.03f*breath,(display?.30f:.394f)+.17f*(s.l.z-.35f)-recoil*.19f);
            s.gl=V(-8,-10,15);
            if(display){s.r=V(.422f,1.095f-.022f*breath,.356f);s.turn=10;s.look-=7;}
            if(block){
                s.l=V(-.42f,.912f,.45f);s.r=V(.296f,1.24f,.452f);
                pitch=21;azimuth=83;twist=hook?90:0;
                s.turn=1;s.gl.z=-55;
            }else if(strike){
                bool heavy=move==Move.Kick;
                float hit=Gear.Windup(kit,heavy);
                float pull=hit*.58f,pass=hit+(length-hit)*.31f;
                float wind=Bell(0,pull,hit,age),drive=Bell(pull,hit,pass,age);
                float follow=Bell(hit,pass,length,age);
                float reach=Clamp01((gap-1.13f)/(spear?1.16f:.78f));
                float forward=drive*(heavy?.97f:.81f)+.42f*follow;
                s.crouch+=wind*(heavy?.136f:.059f)+follow*.071f;
                s.lunge+=forward*(.04f+.214f*reach);
                s.left.z+=forward*.165f;
                s.lean+=forward*(heavy?15:9)-wind*10;
                s.turn+=-31*wind+30*drive+(spear?21:50)*follow;
                s.tilt+=wind*7-follow*9;
                s.look-=s.turn*.7f;s.nod-=s.lean*.35f;
                s.r+=V(.098f,-.115f,-.39f)*forward;
                if(spear){
                    // The back hand draws in first, then pushes through the
                    // lead hand. Choke up on the shaft at very close range.
                    float point=wind+drive+follow;
                    s.l=Aim(s.l,V(-.445f,.921f,-.17f),wind);
                    s.l=Aim(s.l,V(-.196f,1.06f,.198f+.47f*reach),drive);
                    s.l=Aim(s.l,V(-.263f,.959f,.286f),follow);
                    s.r=Aim(s.r,V(.026f,1.051f,.582f),point);
                    azimuth=Lerp(azimuth,14,wind);
                    azimuth=Lerp(azimuth,7+12*(1-reach),drive);
                    azimuth=Lerp(azimuth,17,follow);
                    pitch=Lerp(pitch,7,wind);
                    pitch=Lerp(pitch,heavy?-4:2,drive);
                    pitch=Lerp(pitch,11,follow);
                    twist=point*42;
                }else{
                    bool chop=heavy && !hook;
                    s.l=Aim(s.l,V(-.637f,chop?1.389f:heavy?.891f:1.139f,.041f),wind);
                    s.l=Aim(s.l,V(-.175f,heavy?.956f:1.08f,.494f+.208f*reach),drive);
                    s.l=Aim(s.l,V(.258f,chop?.527f:.865f,.541f),follow);
                    azimuth+=wind*((chop?-61:-113)-azimuth)+drive*((hook?-14:13)-azimuth)
                        +follow*((chop?51:hook?60:89)-azimuth);
                    pitch+=wind*((chop?94:heavy?-4:19)-pitch)+drive*((chop?-7:5)-pitch)
                        +follow*((chop?-35:heavy?19:-16)-pitch);
                    twist+=wind*((hook?51:chop?86:34)-twist)+drive*((hook?4:chop?87:24)-twist)
                        +follow*((hook?15:chop?55:12)-twist);
                }
            }
            // Local +Y is the handle. Keep the blade broadside in the preview
            // and rotate its edge into the sweep during combat.
            var heading=E(0,azimuth,0)*E(-pitch,0,0);
            var direction=heading*Vector3.forward;
            // Transport the edge with the swing. Re-projecting world right
            // near a sideways cut can flip the blade at exactly 90 degrees.
            var along=display?Vector3.ProjectOnPlane(Vector3.right,direction):heading*Vector3.right;
            grip=Quaternion.LookRotation(Vector3.Cross(along,direction),direction)*E(0,twist,0);
            if(mirror){
                // Keep both faces clear in the two-person lobby portrait.
                var hand=s.r;var glove=s.gr;
                s.r=V(-s.l.x,s.l.y,s.l.z);s.l=V(-hand.x,hand.y,hand.z);
                s.gr=V(s.gl.x,-s.gl.y,-s.gl.z);s.gl=V(glove.x,-glove.y,-glove.z);
                s.turn=-s.turn;s.look+=14;
                Vector3 edge=grip*Vector3.right;
                edge.x=-edge.x;direction.x=-direction.x;
                grip=Quaternion.LookRotation(Vector3.Cross(edge,direction),direction);
            }
        }
    }
}
