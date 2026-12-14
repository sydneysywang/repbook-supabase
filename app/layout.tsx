import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";

export const metadata: Metadata = {
  title: "Repbook",
  description: "A calm, simple workout logger.",
};

export const viewport: Viewport = {
  // Lets env(safe-area-inset-*) report real values, so the phone dock can
  // sit above the iPhone home indicator (components/app-shell.tsx).
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F3D8C7" },
    { media: "(prefers-color-scheme: dark)", color: "#16111A" },
  ],
};

const spaceGrotesk = Space_Grotesk({
  variable: "--font-sans",
  display: "swap",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${spaceGrotesk.variable} font-sans antialiased`}>
        {/*
          Light/dark always follows the system: there's no theme switcher, and
          a fresh storage key ignores any choice saved by the starter's old one.
        */}
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          storageKey="repbook-theme"
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
        <div aria-hidden="true" className="grain" />
      </body>
    </html>
  );
}
