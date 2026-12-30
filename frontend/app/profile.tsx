import { useEffect, useState } from "react";
import {
  Leaf,
  Sun,
  Moon,
  Rocket,
  Cat,
  Mountain,
  Camera,
  KeyRound,
  LogOut,
  Check,
} from "lucide-react";
import Cropper, { type Area } from "react-easy-crop";
import { type Planner } from "@kairo/shared/planner";
import { request } from "../lib/cloud";
import { ApkDownload } from "./apk-download";
const icons = {
  sun: Sun,
  leaf: Leaf,
  moon: Moon,
  rocket: Rocket,
  cat: Cat,
  mountain: Mountain,
};
export function Avatar({ name, avatar }: Pick<Planner, "name" | "avatar">) {
  const Icon = icons[avatar as keyof typeof icons];
  if (avatar?.startsWith("data:image/jpeg;base64,"))
    return <img alt="" src={avatar} />;
  return Icon ? <Icon /> : <>{name.trim().slice(0, 1).toUpperCase()}</>;
}
export function Profile({
  plan,
  save,
  busy,
  saving,
  logout,
  demo,
  live,
}: {
  plan: Planner;
  save: (p: Planner) => void;
  busy: boolean;
  saving: boolean;
  logout: () => void;
  demo: boolean;
  live: string;
}) {
  const [avatar, setAvatar] = useState(plan.avatar),
    [theme, setTheme] = useState(plan.theme ?? "Horizon"),
    [name, setName] = useState(plan.name);
  const [src, image] = useState(""),
    [pos, position] = useState({ x: 0, y: 0 }),
    [zoom, scale] = useState(1),
    [bounds, crop] = useState<Area>(),
    [error, report] = useState("");
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src);
    },
    [src],
  );
  async function useCrop() {
    if (!bounds) return;
    try {
      const photo = new Image();
      photo.src = src;
      await photo.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const { x, y, width, height } = bounds;
      canvas
        .getContext("2d")!
        .drawImage(photo, x, y, width, height, 0, 0, 256, 256);
      setAvatar(canvas.toDataURL("image/jpeg", 0.84));
      image("");
      report("");
    } catch {
      report("Unable to read this image. Choose another photo.");
    }
  }
  if (src)
    return (
      <>
        <h2>Crop profile photo</h2>
        <div className="cropping">
          <Cropper
            image={src}
            aspect={1}
            crop={pos}
            zoom={zoom}
            onCropChange={position}
            onZoomChange={scale}
            onCropComplete={(_, px) => crop(px)}
            onMediaLoaded={() => report("")}
            mediaProps={{
              onError: () => report("This file could not be opened."),
            }}
          />
        </div>
        <small>Drag or use the arrow keys to position the square.</small>
        <label>
          Zoom
          <input
            type="range"
            min="1"
            max="3"
            step=".01"
            value={zoom}
            onChange={(e) => scale(+e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="split">
          <button
            className="secondary"
            onClick={() => {
              report("");
              image("");
            }}
          >
            Cancel
          </button>
          <button className="primary" disabled={!bounds} onClick={useCrop}>
            Use crop
          </button>
        </div>
      </>
    );
  return (
    <>
      <h2>Profile</h2>
      <div className="identity">
        <div className="avatar">
          <Avatar name={name} avatar={avatar} />
        </div>
        <div>
          <label className="upload">
            <Camera size={17} /> Choose photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (
                  !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
                  f.size > 12 * 1024 * 1024
                ) {
                  report("Choose a JPEG, PNG or WebP up to 12 MB.");
                  return;
                }
                crop(undefined);
                scale(1);
                position({ x: 0, y: 0 });
                report("");
                image(URL.createObjectURL(f));
              }}
            />
          </label>
          <small>{demo ? "Temporary sample profile" : live + " · Neon"}</small>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="symbols">
        {[undefined, ...Object.keys(icons)].map((i) => (
          <button
            key={i || "initial"}
            aria-label={i || "Initial"}
            aria-pressed={avatar === i}
            onClick={() => setAvatar(i)}
          >
            <Avatar name={name} avatar={i} />
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) save({ ...plan, avatar, theme, name: name.trim() });
        }}
      >
        <label>
          Display name
          <input
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <strong>Theme</strong>
        <div className="themes">
          {["Horizon", "Lagoon", "Twilight"].map((t) => (
            <button
              key={t}
              data-theme={t}
              type="button"
              aria-pressed={theme === t}
              onClick={() => setTheme(t)}
            >
              <i>{theme === t && <Check size={18} />}</i>
              {t}
            </button>
          ))}
        </div>
        <button
          className="primary"
          disabled={busy || !name.trim()}
          aria-busy={saving}
        >
          {saving ? "Saving…" : "Save profile"}
        </button>
      </form>
      {!demo && <Keys />}
      <ApkDownload />
      <button onClick={logout} disabled={busy}>
        <LogOut size={18} />
        {demo ? "Exit sample" : "Log out"}
      </button>
    </>
  );
}
export function Keys() {
  const [saved, set] = useState<{ model?: string; suffix?: string }>({}),
    [error, report] = useState(""),
    [busy, wait] = useState(false),
    [checking, check] = useState(true),
    [key, type] = useState("");
  useEffect(() => {
    request("/gemini")
      .then(set)
      .catch(() => report("Could not load key status."))
      .finally(() => check(false));
  }, []);
  async function change(remove = false) {
    wait(true);
    report("");
    try {
      set(await request("/gemini", remove ? { remove: true } : { key }));
      type("");
    } catch (e) {
      report((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="keyBox">
      <strong>
        <KeyRound size={18} /> Gemini API key
      </strong>
      {checking ? (
        <p role="status">Checking connection…</p>
      ) : (
        <>
          <p role="status">
            {saved.model
              ? "Connected · ••••" +
                saved.suffix +
                " · " +
                saved.model.replace("models/", "")
              : "Your key is encrypted on the server. Usage is billed to your Google project."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              change();
            }}
          >
            <input
              type="password"
              value={key}
              onChange={(e) => type(e.target.value)}
              aria-label="Gemini API key"
              placeholder={saved.model ? "Replace key" : "Paste your key"}
              autoComplete="off"
              required
            />
            <button disabled={busy || !key.trim()} className="secondary">
              {busy ? "Connecting…" : "Test and save key"}
            </button>
          </form>
          {saved.model && (
            <button
              className="danger"
              disabled={busy}
              onClick={() => {
                if (confirm("Disconnect Gemini and remove your saved key?"))
                  change(true);
              }}
            >
              Remove key
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}
