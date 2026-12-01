import {documentsEnabled} from "../lib/diagrams/environment";
import type { Metadata } from "next";
import "./globals.css";
import "./library.css";
import "./refined.css";
import "./wizard.css";
import "./storage.css";
import "./diagrams.css";
import {LocalDocumentsProvider} from "../components/local-documents-context";
import {CloudProvider} from "../components/cloud-account";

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
      <body className="antialiased"><LocalDocumentsProvider enabled={documentsEnabled()}><CloudProvider>{children}</CloudProvider></LocalDocumentsProvider></body>
    </html>
  );
}
