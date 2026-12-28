for (const name of [
  "NEXT_PUBLIC_API",
  "NEXT_PUBLIC_AUTH",
  "NEXT_PUBLIC_REALTIME",
]) {
  if (!process.env[name])
    throw new Error("Missing " + name + ". See frontend/.env.example.");
}
// Static exports used by Capacitor and local previews still use Neon directly.
// Only use the first-party cookie path when Vercel is serving the rewrite.
const hosted = process.env.VERCEL === "1";
export default {
  env: { NEXT_PUBLIC_AUTH_PROXY: hosted ? "1" : "0" },
  output: "export",
  devIndicators: false,
  transpilePackages: ["@kairo/shared"],
  images: { unoptimized: true },
};
