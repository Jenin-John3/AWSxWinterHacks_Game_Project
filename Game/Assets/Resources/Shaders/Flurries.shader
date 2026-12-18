Shader "Brrcade/Flurries"
{
    SubShader {
        Tags { "Queue"="Transparent+20" "RenderType"="Transparent" }
        Pass {
            Cull Off ZWrite Off
            Blend SrcAlpha OneMinusSrcAlpha
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            struct App { float4 pos:POSITION; fixed4 col:COLOR; float3 uv:TEXCOORD0; };
            struct Out { float4 p:SV_POSITION; fixed4 c:COLOR; half3 uv:TEXCOORD0; };
            Out vert(App v){
                Out o;
                o.p=UnityObjectToClipPos(v.pos);
                o.c=v.col;
                #ifndef UNITY_COLORSPACE_GAMMA
                    o.c.rgb=GammaToLinearSpace(o.c.rgb);
                #endif
                o.uv=v.uv;
                return o;
            }
            fixed4 frag(Out i):SV_Target{
                half2 p=abs(i.uv.xy);
                half d=dot(p,p);
                if(i.uv.z>3.5){
                    // Fold six arms of the snow crystal into one sector.
                    half2 q=abs(p-2*min(0.0,dot(p,half2(-.866,.5)))*half2(-.866,.5));
                    half branch=1-smoothstep(.055,.135,abs(q.y-.38-q.x)*.707);
                    half shape=max(1-smoothstep(.065,.145,q.x),branch*(1-smoothstep(.16,.30,q.x)));
                    return fixed4(i.c.rgb,i.c.a*shape*(1-smoothstep(.68,.96,d)));
                }
                if(i.uv.z>2.5){
                    half3 n=half3(i.uv.xy,sqrt(saturate(1-d)));
                    half light=saturate(dot(n,half3(-.43,.66,.61))+.23);
                    half3 ball=lerp(half3(.09,.5,.87),half3(.98,1,1),light);
                    ball=lerp(ball,half3(.79,1,1),smoothstep(.73,.87,d));
                    ball=lerp(ball,half3(.005,.16,.33),smoothstep(.86,.94,d));
                    return fixed4(ball,1-smoothstep(.91,1.0,d));
                }
                half soft=saturate((1-d)*1.14);
                half star=1-smoothstep(.68,.99,p.x+p.y+3*p.x*p.y);
                half alpha=i.uv.z<.5?soft*soft:(i.uv.z<1.5?saturate((1-d)*5):star);
                return fixed4(i.c.rgb,i.c.a*alpha);
            }
            ENDCG
        }
    }
}
