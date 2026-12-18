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
                half soft=saturate((1-d)*1.14);
                half star=1-smoothstep(.68,.99,p.x+p.y+3*p.x*p.y);
                half alpha=i.uv.z<.5?soft*soft:(i.uv.z<1.5?saturate((1-d)*5):star);
                return fixed4(i.c.rgb,i.c.a*alpha);
            }
            ENDCG
        }
    }
}
