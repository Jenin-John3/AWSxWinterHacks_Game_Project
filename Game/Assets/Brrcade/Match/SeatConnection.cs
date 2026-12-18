using System;
using System.Threading;
using System.Threading.Tasks;

namespace Brrcade
{
    // For an existing room only, allow one extra TLS handshake if the first
    // one stalls. Never race a room creation, a hello or an input. Only the
    // selected connection can receive a seat token or send application data.
    public static class SeatConnection
    {
        public static async Task<T> Open<T>(Func<CancellationToken,Task<T>> dial,
            int fallbackAfterMs,CancellationToken stop) where T:class,IDisposable
        {
            stop.ThrowIfCancellationRequested();
            using var first=CancellationTokenSource.CreateLinkedTokenSource(stop);
            Task<T> primary=Start(dial,first.Token);
            if(fallbackAfterMs<=0 || primary.IsCompleted)
                return await Take(primary,stop).ConfigureAwait(false);
            using var timer=CancellationTokenSource.CreateLinkedTokenSource(stop);
            await Task.WhenAny(primary,Task.Delay(fallbackAfterMs,timer.Token)).ConfigureAwait(false);
            timer.Cancel();
            if(primary.IsCompleted || stop.IsCancellationRequested)
                return await Take(primary,stop).ConfigureAwait(false);

            using var second=CancellationTokenSource.CreateLinkedTokenSource(stop);
            Task<T> backup=Start(dial,second.Token);
            Task<T> early=await Task.WhenAny(primary,backup).ConfigureAwait(false);
            Task<T> late=early==primary?backup:primary;
            // A fast failure should never pre-empt a good handshake.
            if(early.Status!=TaskStatus.RanToCompletion){
                await Discard(early).ConfigureAwait(false);
                return await Take(late,stop).ConfigureAwait(false);
            }
            (early==primary?second:first).Cancel();
            _=Discard(late);
            return await Take(early,stop).ConfigureAwait(false);
        }
        static Task<T> Start<T>(Func<CancellationToken,Task<T>> dial,CancellationToken ct){
            try{return dial(ct);}
            catch(Exception error){return Task.FromException<T>(error);}
        }
        static async Task<T> Take<T>(Task<T> pending,CancellationToken stop) where T:class,IDisposable {
            T socket=await pending.ConfigureAwait(false);
            if(stop.IsCancellationRequested){
                socket.Dispose();
                stop.ThrowIfCancellationRequested();
            }
            return socket;
        }
        static async Task Discard<T>(Task<T> pending) where T:class,IDisposable {
            // Some transports can finish after cancellation. Close those too.
            try{(await pending.ConfigureAwait(false))?.Dispose();}
            catch(Exception){ /* This connection never acquired a seat. */ }
        }
    }
}
