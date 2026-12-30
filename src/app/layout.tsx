import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Purchase decision workbench",
  description:
    "Compare purchase options, see who can approve, and record the reason for each decision.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
