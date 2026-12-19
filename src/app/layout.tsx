import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Splash } from "@/components/hud/splash";
import { site } from "@/config/site";
import "./globals.css";

// Self-hosted so the app works offline (e.g. on the defence laptop).
const sans = localFont({
  src: "./fonts/Geist-Variable.woff2",
  variable: "--font-sans",
  weight: "100 900",
  display: "swap",
});

const mono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  variable: "--font-mono",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  ...(site.url ? { metadataBase: new URL(site.url) } : {}),
  title: { default: site.name, template: `%s · ${site.shortName}` },
  description: site.description,
  applicationName: site.shortName,
  ...(site.author.name ? { authors: [{ name: site.author.name, url: site.author.github || undefined }], creator: site.author.name } : {}),
  openGraph: { title: site.name, description: site.description, type: "website", siteName: site.shortName },
  twitter: { card: "summary_large_image", title: site.name, description: site.description },
};

export const viewport: Viewport = {
  themeColor: "#050907",
  colorScheme: "dark",
};

// Runs before first paint:
// - marks that JavaScript runs (reveal animations and the splash rely on it);
// - skips the splash if it already played in this tab;
// - restores the collapsed sidebar, so it never flashes open.
const railScript = `(function(d){d.classList.add("js");try{if(sessionStorage.getItem("pyra.splash"))d.classList.add("splash-seen")}catch(e){}try{if(localStorage.getItem("pyra.rail")==="collapsed")d.dataset.rail="collapsed"}catch(e){}})(document.documentElement)`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: railScript }} />
      </head>
      <body>
        <Splash />
        {children}
      </body>
    </html>
  );
}
