import type { Metadata } from "next";
import { Bangers, Comic_Neue } from "next/font/google";
import "./globals.css";

const comicDisplay = Bangers({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-comic-display",
  display: "swap",
});

const comicBody = Comic_Neue({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-comic-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Marvel Champions Web — Tauler Multijugador",
  description:
    "Adaptació web multijugador en temps real de Marvel Champions: The Card Game amb totes les cartes de MarvelCDB.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ca"
      className={`dark ${comicDisplay.variable} ${comicBody.variable}`}
    >
      <body className="min-h-screen bg-[#0c1d4a] text-white antialiased selection:bg-[#ffde00] selection:text-black">
        {/* Hidden SVG filters for authentic hand-inked, uneven comic-book borders (applied ONLY to decorative borders, never text) */}
        <svg
          aria-hidden="true"
          className="fixed w-0 h-0 pointer-events-none"
          style={{ position: "absolute", width: 0, height: 0 }}
        >
          <defs>
            <filter id="comic-ink-edge" x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.025 0.04"
                numOctaves="2"
                seed="7"
                result="noise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale="3.2"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
            <filter id="comic-ink-heavy" x="-6%" y="-6%" width="112%" height="112%">
              <feTurbulence
                type="turbulence"
                baseFrequency="0.03 0.05"
                numOctaves="3"
                seed="19"
                result="noise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale="4.5"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
        {children}
      </body>
    </html>
  );
}
