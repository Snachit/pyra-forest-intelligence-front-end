import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted so the app works offline (e.g. on the defence laptop).
const display = localFont({
  src: "./fonts/Unbounded-Variable.woff2",
  variable: "--font-display",
  weight: "200 900",
  display: "swap",
});

const sans = localFont({
  src: [
    { path: "./fonts/IBMPlexSans-400.woff2", weight: "400" },
    { path: "./fonts/IBMPlexSans-500.woff2", weight: "500" },
    { path: "./fonts/IBMPlexSans-600.woff2", weight: "600" },
  ],
  variable: "--font-sans",
  display: "swap",
});

const mono = localFont({
  src: [
    { path: "./fonts/IBMPlexMono-400.woff2", weight: "400" },
    { path: "./fonts/IBMPlexMono-500.woff2", weight: "500" },
  ],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "PYRA — Forest Intelligence",
    template: "%s · PYRA",
  },
  description:
    "PYRA estimates how large a wildfire could grow if one starts, using only information known before ignition. An academic ML project built on a synthetic dataset.",
};

export const viewport: Viewport = {
  themeColor: "#05070b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
