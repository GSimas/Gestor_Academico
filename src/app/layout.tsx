import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Jardim Digital - Gestão Acadêmica",
  description: "Sistema de gestão de produção intelectual",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-br" suppressHydrationWarning>
      {/* Movemos as cores para cá:
          - bg-white / dark:bg-[#09090b]
          - text-slate-900 / dark:text-slate-50
      */}
      <body
        className={`
          ${geistSans.variable} 
          ${geistMono.variable} 
          min-h-screen flex flex-col antialiased
          bg-white text-slate-900 
          dark:bg-[#09090b] dark:text-slate-50
          transition-colors duration-300
        `}
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}