import type { Metadata } from "next";
import "./globals.css";
import "./library.css";
import "./refined.css";

export const metadata: Metadata = {
  title: "Generación Seersolar",
  description: "Generación Seersolar: estima la generación de paneles solares en República Dominicana con datos históricos de PVGIS.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="antialiased">{children}</body>
    </html>
  );
}
