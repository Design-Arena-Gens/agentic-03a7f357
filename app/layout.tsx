export const metadata = {
  title: "Lightning Globe - Real-time (Demo)",
  description: "Real-time lightning visualization on a 3D globe using Three.js"
};

import "./globals.css";
import type { ReactNode } from "react";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

