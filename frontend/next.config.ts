for (const name of [
  "NEXT_PUBLIC_API",
  "NEXT_PUBLIC_AUTH",
  "NEXT_PUBLIC_REALTIME",
]) {
  if (!process.env[name])
    throw new Error("Missing " + name + ". See frontend/.env.example.");
}
export default {
  output: "export",
  devIndicators: false,
  transpilePackages: ["@kairo/shared"],
  images: { unoptimized: true },
};
