import { useEffect, useState } from "react";
import type { SlipstreamPhoto } from "./engine";

const hasWebGL = () => {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
};

const fallbackRequested = () =>
  document.querySelector<HTMLElement>("[data-slipstream]")?.dataset
    .slipstreamFallback === "true";

export const FallbackGrid = ({ photos }: { photos: SlipstreamPhoto[] }) => {
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!hasWebGL() || fallbackRequested()) setUnavailable(true);
    const onFallback = () => setUnavailable(true);
    window.addEventListener("slipstream:fallback", onFallback);
    return () => window.removeEventListener("slipstream:fallback", onFallback);
  }, []);

  if (!unavailable) return null;

  return (
    <div
      className="slipstream-fallback"
      role="group"
      aria-label="Street photographs of Japan at night"
    >
      <ul className="slipstream-fallback-grid">
        {photos.map((photo) => (
          <li key={photo.file}>
            <figure>
              <img
                src={photo.image}
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                loading="lazy"
              />
            </figure>
          </li>
        ))}
      </ul>
    </div>
  );
};
