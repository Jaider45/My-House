"use client";

import { useState } from "react";

/**
 * Video dentro de la lección, con los controles del navegador. La dirección va firmada y cambia cada vez que el
 * servidor vuelve a pintar la página (por ejemplo, al calificar): se conserva la primera para no cortar el video.
 * Los subtítulos ya vienen dibujados en la imagen.
 */
export function Reproductor({ src, portada, titulo }: { src: string; portada?: string; titulo: string }) {
  const [inicial] = useState({ src, portada });
  const [fallo, setFallo] = useState(false);
  if (fallo) return <p className="rounded-2xl border border-borde bg-elevada px-5 py-[18px] text-sm text-cuerpo">No pudimos cargar el video. Vuelve a abrir la lección para intentarlo de nuevo.</p>;
  return (
    <video
      src={inicial.src}
      poster={inicial.portada}
      controls
      controlsList="nodownload"
      playsInline
      preload="metadata"
      aria-label={`Video: ${titulo}`}
      onError={() => setFallo(true)}
      className="aspect-video w-full rounded-2xl bg-monte"
    />
  );
}
