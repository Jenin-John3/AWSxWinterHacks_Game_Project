Shader "Brrcade/Enamel"
{
    Properties {
        _Flash ("Impact flash", Range(0,1)) = 0
        _Tint ("Tonal wash", Color) = (1,1,1,1)
    }
    SubShader {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" }
        Pass {
            Cull Back ZWrite On
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #include "UnityCG.cginc"
            struct App { float4 pos:POSITION; float3 n:NORMAL; fixed4 paint:COLOR; };
            struct Vary { float4 pos:SV_POSITION; half3 n:TEXCOORD0; half3 v:TEXCOORD1; half4 col:COLOR; };
            half _Flash;
            half4 _Tint;
            Vary vert(App v){
                Vary o;
                o.pos=UnityObjectToClipPos(v.pos);
                float3 world=mul(unity_ObjectToWorld,v.pos).xyz;
                o.n=UnityObjectToWorldNormal(v.n);
                o.v=normalize(_WorldSpaceCameraPos-world);
                o.col=v.paint;
                #ifndef UNITY_COLORSPACE_GAMMA
                    o.col.rgb=GammaToLinearSpace(o.col.rgb);
                #endif
                return o;
            }
            half4 frag(Vary i):SV_Target {
                half3 n=normalize(i.n),v=normalize(i.v);
                half3 right=UNITY_MATRIX_V[0].xyz;
                half3 key=normalize(half3(0,.88,0)+v*.74-right*.56);
                half diffuse=saturate(dot(n,key)*.65+.35);
                half hemi=saturate(n.y*.5+.5);
                half3 bounce=lerp(half3(.45,.36,.4),half3(.52,.65,.83),hemi);
                half3 light=bounce*.79+half3(.88,.79,.65)*diffuse;
                half3 sheen=lerp(half3(.52,.84,1),half3(1,.78,.46),saturate(dot(n,right)*.5+.5));
                half edge=1-saturate(dot(n,v));
                half fresnel=edge*edge*edge;
                half3 reflected=reflect(-v,n);
                half spec=saturate(dot(key,reflected));
                spec=spec*spec;spec=spec*spec;spec=spec*spec;spec=spec*spec;
                half3 surface=i.col.rgb*light*_Tint.rgb;
                surface+=sheen*(fresnel*(.045+.185*hemi)+spec*spec*(.02+.30*i.col.a*i.col.a));
                surface+=_Flash*half3(.96,.67,.32);
                return half4(surface,1);
            }
            ENDCG
        }
    }
}
