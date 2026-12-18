using UnityEditor;
using UnityEngine;

namespace Heisenet.Editor
{
    public sealed class AssetRules : AssetPostprocessor
    {
        void OnPreprocessTexture()
        {
            if(!assetPath.StartsWith("Assets/Resources/Ink/") && !assetPath.StartsWith("Assets/Brand/"))return;
            var t=(TextureImporter)assetImporter;
            t.textureType=TextureImporterType.Default;t.alphaIsTransparency=true;
            t.mipmapEnabled=false;t.wrapMode=TextureWrapMode.Clamp;t.npotScale=TextureImporterNPOTScale.None;
            t.filterMode=FilterMode.Bilinear;
            t.textureCompression=TextureImporterCompression.Uncompressed;
            t.maxTextureSize=2048;
        }
    }
}
