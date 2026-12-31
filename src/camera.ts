import { useCallback, useEffect, useRef, useState } from 'react';

/** Shows the back camera in a video element, and brings it back whenever the phone takes it away. */
export function useCamera(active: boolean) {
  const video = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream>(null), starting = useRef(false), gone = useRef(false);
  const [state, setState] = useState<'starting' | 'ready' | 'denied'>('starting');

  const start = useCallback(async () => {
    if (starting.current || document.hidden) return;
    starting.current = true;
    try {
      if (stream.current?.getVideoTracks()[0]?.readyState !== 'live') {
        const next = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        if (gone.current) return next.getTracks().forEach(t => t.stop());
        stream.current = next;
        next.getVideoTracks()[0]!.addEventListener('ended', () => void start());
        video.current!.srcObject = next;
      }
      await video.current!.play();
      setState('ready');
    } catch (e) {
      // Leaving the app interrupts the video. That isn't a missing camera.
      if ((e as Error).name !== 'AbortError') setState('denied');
    } finally { starting.current = false; }
  }, []);

  useEffect(() => {
    gone.current = false;
    void start();
    const back = () => void start();
    document.addEventListener('visibilitychange', back);
    return () => { gone.current = true; document.removeEventListener('visibilitychange', back); stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  }, [start]);
  // The camera rests while the calendar covers it. Stopping it fully would make iPhones ask for permission again.
  useEffect(() => { stream.current?.getVideoTracks().forEach(t => { t.enabled = active; }); }, [active, state]);

  return { video, state, start };
}
