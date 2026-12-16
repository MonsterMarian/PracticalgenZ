import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "cz.practicalgenz.app",
  appName: "Practic GenZ",
  webDir: "out",
  android: { backgroundColor: "#8CC8F5" },
  plugins: {
    // Android 15+ kreslí edge-to-edge; Capacitor vstřikuje --safe-area-inset-* pro globals.css.
    SystemBars: { insetsHandling: "css" },
  },
};

export default config;
