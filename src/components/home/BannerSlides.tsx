"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { optimizedImageUrl } from "@/lib/cloudinary/image";

const ROTATE_MS = 4000;

/**
 * Two portrait pictures side by side. With more than two, the row moves along one picture at a time.
 * Hovering, focusing or the pause button stops it. Visitors who prefer reduced motion move it with the dots.
 */
export function BannerSlides({ images }: { images: string[] }) {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  const positions = Math.max(1, images.length - 1);
  const current = index % positions;

  useEffect(() => {
    if (positions < 2 || held || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % positions), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [positions, held, paused]);

  return (
    <div
      className="relative aspect-[3/2] w-full overflow-hidden lg:aspect-auto lg:min-h-[420px]"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div
        className="absolute inset-0 flex transition-transform duration-700 ease-in-out motion-reduce:transition-none"
        style={{ transform: `translateX(-${current * 50}%)` }}
      >
        {images.map((url) => (
          <div key={url} className={`relative h-full shrink-0 ${images.length === 1 ? "w-full" : "w-1/2"}`}>
            <Image
              src={optimizedImageUrl(url, 1000)}
              alt=""
              fill
              sizes={images.length === 1 ? "(max-width: 1024px) 100vw, 600px" : "(max-width: 1024px) 50vw, 300px"}
              className="object-cover"
            />
          </div>
        ))}
      </div>

      {positions > 1 && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center rounded-full bg-black/55 px-1.5">
          {Array.from({ length: positions }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show pictures ${i + 1} and ${i + 2}`}
              aria-current={i === current}
              className="flex h-8 items-center px-1.5"
            >
              <span className={`block h-2 rounded-full transition-all ${i === current ? "w-6 bg-lime" : "w-2 bg-white/70"}`} />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play pictures" : "Pause pictures"}
            className="flex h-8 w-8 items-center justify-center text-white motion-reduce:hidden"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        </div>
      )}
    </div>
  );
}
