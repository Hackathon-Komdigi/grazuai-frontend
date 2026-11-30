import { useState } from "react";
import { Play } from "lucide-react";
import razuMascot from "@/assets/razu-mascot-wave.png";

const youtubeVideo = import.meta.env["VITE_HERO_YOUTUBE_VIDEO"]?.trim() || "ZMZ1NbLGl_E";

function youtubeId(value: string): string | null {
  if (/^[a-zA-Z0-9_-]{11}$/.test(value)) return value;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    let id: string | null = null;
    if (host === "youtu.be" || host === "www.youtu.be") id = url.pathname.slice(1);
    if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
      ].includes(host)
    ) {
      id =
        url.pathname === "/watch"
          ? url.searchParams.get("v")
          : (url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] ?? null);
    }
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function HeroYouTubePlayer() {
  const id = youtubeId(youtubeVideo);
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);

  return (
    <div className="hero-video-frame">
      <img
        src={razuMascot}
        alt="RAZU, maskot Grazu-AI, melambaikan tangan di samping video"
        width={1199}
        height={1312}
        className="razu-mascot-back"
      />
      <p className="razu-callout">
        Lihat video ini untuk tau apa itu <strong>Grazu-AI!</strong>
      </p>
      <div className="hero-video relative w-full overflow-hidden rounded-md bg-black">
        {id && !ready ? (
          <button
            type="button"
            aria-label="Putar video profil GRAZU-AI"
            onClick={() => setStarted(true)}
            className="hero-video-preview relative h-full w-full cursor-pointer bg-black focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-primary"
          >
            <img
              src={`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`}
              alt=""
              width={1280}
              height={720}
              className="h-full w-full object-cover"
            />
            <span className="hero-video-play" aria-hidden="true">
              <Play className="h-7 w-7 fill-current" />
            </span>
          </button>
        ) : !id ? (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
            Video pengantar GRAZU-AI belum tersedia.
          </div>
        ) : null}
        {id && started && (
          <iframe
            title="Video pengantar GRAZU-AI"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`}
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            onLoad={() => setReady(true)}
            className={`absolute inset-0 h-full w-full border-0 ${ready ? "" : "pointer-events-none opacity-0"}`}
          />
        )}
      </div>
    </div>
  );
}
