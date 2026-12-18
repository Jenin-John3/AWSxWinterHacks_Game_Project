Shader "Brrcade/Mat"
{
    Properties {
        _Kind ("Stamp", Float) = 0
        _Life ("Life", Float) = 1
        _TimeLeft ("Interval", Float) = 1
    }
    SubShader {
        Tags { "Queue"="Transparent" "RenderType"="Transparent" "IgnoreProjector"="True" }
        Pass {
            ZWrite Off Cull Off
            Blend SrcAlpha OneMinusSrcAlpha
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #include "UnityCG.cginc"
            struct Out { float4 p : SV_POSITION; float2 uv : TEXCOORD0; };
            half _Kind, _Life, _TimeLeft;
            Out vert(appdata_base v){
                Out o;
                o.p = UnityObjectToClipPos(v.vertex);
                o.uv = v.texcoord.xy*2-1;
                return o;
            }
            float ridge(float n, float s){return 1-smoothstep(s,s+.018,abs(n));}
            half4 frag(Out i) : SV_Target {
                float2 p=i.uv;
                float d=length(p);
                if(_Kind<.5){
                    float a=saturate(1-d*d);
                    return half4(.003,.009,.04,a*a*_Life);
                }
                if(_Kind<1.5){
                    // Six angled crystal branches and a broken rim.
                    float2 q=abs(p);
                    q=abs(q-2*min(0.0,dot(q,float2(-.866,.5)))*float2(-.866,.5));
                    q=abs(q-2*min(0.0,dot(q,float2(.866,-.5)))*float2(.866,-.5));
                    float r=max(q.y,dot(q,float2(.866,.5)));
                    float edge=lerp(d,r, .53);
                    float crystal=max(ridge(q.x,.012),ridge(q.y-1.732*q.x,.012));
                    crystal=max(crystal,max(ridge(q.y-q.x-.32,.014),ridge(q.y-q.x-.54,.013))*step(q.x,.165));
                    crystal*=1-smoothstep(.72,.79,d);
                    float cracks=ridge(edge-.914,.014)+ridge(edge-.863,.004)*.4;
                    float pane=smoothstep(.17,.18,q.x)*.17+step(q.y,.46)*.11;
                    half3 ice=lerp(half3(.008,.33,.62),half3(.25,.85,1),saturate(pane+q.y*.62+crystal*.94));
                    half3 rgb=lerp(ice,half3(.72,1,1),saturate(cracks));
                    float a=.56+.22*pane+.32*cracks+.35*crystal;
                    return half4(rgb,saturate(a)*(1-smoothstep(.924,.995,edge))*_Life);
                }
                if(_Kind<2.5){
                    float theta=atan2(p.x,p.y+.0001);
                    float ring=ridge(d-.894,.047);
                    float gauge=ring*step(.5+theta*.159155,_TimeLeft);
                    // Painted clay cup and its two wisps.
                    float cup=max(step(abs(p.x),.228+.29*p.y)*step(-.40,p.y)*step(p.y,.039),
                        ridge(p.y-.11,.03)*step(abs(p.x),.265));
                    float wisp=ridge(abs(p.x+.036*sin(18*p.y+_Time.y*5))-.109,.026)*step(.212,p.y)*step(p.y,.516);
                    float icon=saturate(cup+wisp+ridge(p.y+.486,.019)*step(abs(p.x),.29));
                    half3 col=lerp(half3(1,.09,.005),half3(1,.42,.016),saturate(d*.66+.09*sin(_Time.y*4)));
                    col=lerp(col,half3(.59,.156,.006),ring);
                    col=lerp(col,half3(1,.77,.19),saturate(gauge+ridge(d-.77,.004)*.54));
                    return half4(lerp(col,half3(1,.96,.62),icon),(.71+.26*max(icon,ring))*(1-smoothstep(.934,.997,d))*_Life);
                }
                float arc=ridge(d-.957,.016)+.46*ridge(d-.881,.004);
                float angle=atan2(p.x,p.y+.001);
                float ticks=step(.35,cos(angle*32))*ridge(d-.928,.013);
                return half4(.08,1,.68,saturate(arc+ticks)*_Life);
            }
            ENDCG
        }
    }
}
