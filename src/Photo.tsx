import { useEffect, useState } from 'react';
import { getPhoto } from './meals';

/** A saved photo. It fades in, and the old one stays up until the new one is ready. */
export function Photo({ id, small }: { id: string; small?: boolean }) {
  const [url, setUrl] = useState<string>(), [shown, setShown] = useState(false);
  useEffect(() => {
    let live = true;
    getPhoto(id, small).then(blob => { if (live && blob) setUrl(URL.createObjectURL(blob)); }, () => { /* stays blank */ });
    return () => { live = false; };
  }, [id, small]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url ? <img className={`photo ${shown ? 'on' : ''}`} src={url} alt="" draggable={false} decoding="async" onLoad={() => setShown(true)} /> : null;
}
