import type { Metadata } from "next";
import { EB_Garamond, Source_Sans_3 } from "next/font/google";
import { DEFAULT_UI_THEME, UI_THEME_BOOT_SCRIPT } from "@/styles/uiTheme";
import "./globals.css";

/* FR-967: the UI kit's faces, self-hosted at build time as small latin woff2 files (variable weights, no synthetic bold);
   tokens.css --font-heading and --font-body use them, so the variables sit on <html> where :root resolves those */
const garamond = EB_Garamond({
  variable: "--font-eb-garamond",
  subsets: ["latin"],
  display: "swap",
});

const sourceSans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Imperialism",
  description: "A web remake of the 1997 strategy game Imperialism",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // FR-969: the default theme from the server; the boot script swaps in a stored one before the first paint, so the
  // attribute may differ from the server's at hydration (suppressHydrationWarning on <html> only)
  return (
    <html lang="en" data-theme={DEFAULT_UI_THEME} className={`${garamond.variable} ${sourceSans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: UI_THEME_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
