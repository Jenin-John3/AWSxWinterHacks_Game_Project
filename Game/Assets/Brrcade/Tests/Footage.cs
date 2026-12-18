#if UNITY_EDITOR_WIN || (BRRCADE_QA && UNITY_STANDALONE_WIN)
using System;
using System.IO;
using System.Diagnostics;
using UnityEngine;
using Debug=UnityEngine.Debug;

namespace Brrcade
{
    // Optional capture for scripted Play Mode runs. Camera.Render captures
    // only the test scene and its HUD. This file is excluded from Android.
    public sealed partial class BrrcadeGame
    {
        const int FrameRate=30;
        Process encoder;
        Stream video;
        StreamWriter marks;
        byte[] rgb;
        double startedAt;
        int written,rendered,previousRound,previousPhase=-1;
        string lastScreen;
        int ClipFrame=>Math.Max(0,(int)Math.Round((Time.realtimeSinceStartupAsDouble-startedAt)*FrameRate));
        partial void ReportSetup(){
            if(Environment.GetEnvironmentVariable("BRRCADE_RECORD")!="1")return;
            string path=Path.Combine(directory,"gameplay.mp4");
            if(File.Exists(path))throw new IOException("Choose an unused capture directory.");
            string size=monitor.width+"x"+monitor.height;
            var setup=new ProcessStartInfo("ffmpeg.exe",
                "-nostdin -v error -f rawvideo -pixel_format rgb24 -video_size "+size+
                " -framerate "+FrameRate+" -i pipe:0 -vf vflip -an -c:v libx264 -crf 15"+
                " -threads 3 -preset veryfast -pix_fmt yuv420p -movflags +faststart -n gameplay.mp4"){
                WorkingDirectory=directory,CreateNoWindow=true,UseShellExecute=false,RedirectStandardInput=true
            };
            encoder=Process.Start(setup);
            video=encoder.StandardInput.BaseStream;
            rgb=new byte[monitor.width*monitor.height*3];
            marks=new StreamWriter(Path.Combine(directory,"timeline.tsv"));
            startedAt=Time.realtimeSinceStartupAsDouble;
            marks.WriteLine("0\tutc\t"+DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
            SoundRig.Heard+=MarkSound;
            Application.quitting+=StopMovie;
        }
        void MarkSound(Cue cue,float level,float speed){
            marks?.WriteLine(FormattableString.Invariant($"{ClipFrame}\tsound\t{cue}\t{level:F3}\t{speed:F3}"));
        }
        partial void VideoFrame(){
            if(encoder==null)return;
            int index=ClipFrame;
            if(lastScreen!=seen){
                lastScreen=seen;
                marks.WriteLine(index+"\tpage\t"+seen);
            }
            if(Live && (previousRound!=frame.round || previousPhase!=frame.phase)){
                previousRound=frame.round;previousPhase=frame.phase;
                marks.WriteLine(index+"\tfight\t"+frame.round+"\t"+frame.phase+"\t"+frame.Tick);
            }
            if(index<written)return;
            if(index>FrameRate*204){StopMovie();return;}
            // Duplicate the previous picture at its original duration when a
            // render frame is missed. The recording keeps the match's clock.
            while(written>0 && written<index){
                video.Write(rgb,0,rgb.Length);written++;
            }
            GrabFrame();
            frameGrab.GetRawTextureData<byte>().CopyTo(rgb);rendered++;
            do{video.Write(rgb,0,rgb.Length);written++;}while(written<=index);
        }
        partial void StopMovie(){
            if(encoder==null)return;
            SoundRig.Heard-=MarkSound;
            Application.quitting-=StopMovie;
            marks?.Dispose();marks=null;
            var process=encoder;encoder=null;
            video.Close();video=null;
            if(!process.WaitForExit(15000) || process.ExitCode!=0)
                Debug.LogError("Movie encoding failed");
            else Debug.Log("CAPTURE frames="+written+" distinct="+rendered);
            process.Dispose();rgb=null;
        }
    }
}
#endif
