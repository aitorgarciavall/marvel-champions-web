import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="ca" className="dark">
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased selection:bg-red-600/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
