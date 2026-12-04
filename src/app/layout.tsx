import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Filinexa", template: "%s | Filinexa" },
  description: "A clear foundation for modern workforce and payroll operations.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
