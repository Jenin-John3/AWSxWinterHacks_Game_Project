using UnityEditor;
using UnityEngine;

namespace Heisenet.Editor
{
    public sealed class AssetRules : AssetPostprocessor
    {
        void OnPreprocessAudio()
        {
            if(!assetPath.StartsWith("Assets/Resources/Sound/"))return;
            var importer=(AudioImporter)assetImporter;
            bool bed=assetPath.EndsWith(".ogg");
            var settings=importer.defaultSampleSettings;
            settings.loadType=bed?AudioClipLoadType.CompressedInMemory:AudioClipLoadType.DecompressOnLoad;
            settings.sampleRateSetting=AudioSampleRateSetting.PreserveSampleRate;
            settings.compressionFormat=bed?AudioCompressionFormat.Vorbis:AudioCompressionFormat.PCM;
            settings.quality=.85f;
            importer.defaultSampleSettings=settings;
            importer.forceToMono=!bed;
        }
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
