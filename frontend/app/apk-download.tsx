import { Capacitor } from "@capacitor/core";
import { Download } from "lucide-react";

export function ApkDownload() {
  if (Capacitor.isNativePlatform()) return null;
  return (
    <a
      className="secondary apkDownload"
      href="https://github.com/sh4dabexe/KAIRO/releases/latest/download/KAIRO.apk"
    >
      <Download size={18} aria-hidden="true" />
      Download Android APK
    </a>
  );
}
