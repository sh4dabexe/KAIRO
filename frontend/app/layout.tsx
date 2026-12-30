import "@fontsource-variable/manrope/index.css";
import "./globals.css";
export const metadata = {
  title: "KAIRO",
  description: "Your goals, one day at a time.",
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
import "./horizon.css";
import "./feedback.css";
