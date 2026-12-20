import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "SubStop — subscriptions, under control",
  description: "Know what renews, when it renews, and what it costs."
};
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
