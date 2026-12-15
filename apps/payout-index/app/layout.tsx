import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Payout Index",
  description:
    "What Superteam rewards paid in tokens were worth at the deadline, at payout and at the latest snapshot.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
