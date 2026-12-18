Shader "Brrcade/Snowfield"
{
    Properties { _MainTex ("Night market", 2D) = "black" {} }
    SubShader {
        Tags { "RenderType" = "Opaque" "Queue" = "Background" }
        Pass {
            ZWrite Off ZTest Always Cull Off
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            struct Out { float4 p : SV_POSITION; float2 uv : TEXCOORD0; };
            sampler2D _MainTex;
            float4 _Crop;
            Out vert(appdata_base v){
                Out o;
                o.p = UnityObjectToClipPos(v.vertex);
                o.uv = (v.texcoord.xy - .5) * _Crop.xy + _Crop.zw;
                return o;
            }
            fixed4 frag(Out i) : SV_Target { return tex2D(_MainTex, i.uv); }
            ENDCG
        }
    }
}
