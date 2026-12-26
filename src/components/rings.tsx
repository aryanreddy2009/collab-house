"use client";
import { useEffect, useRef } from "react";

/**
 * The opening scene: two rings, one for each side. The red ring has a gap. As the page scrolls it slides over the
 * chrome ring and closes around it. Without WebGL a still picture of the finished rings is shown instead.
 */
export function Rings({ poster = "/rings.webp" }: { poster?: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!;
    let stop = () => {}, gone = false;
    import("./rings-scene").then(({ startRings }) => { if (!gone) stop = startRings(el); })
      .catch(() => el.classList.add("still"));
    return () => { gone = true; stop(); };
  }, []);
  return (
    <div ref={host} className="rings" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster} alt="" />
    </div>
  );
}
