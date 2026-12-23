import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { ToastContainer } from "react-toastify";
import "./globals.css";

const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Prescripto", template: "%s | Prescripto" },
  description: "Book appointments with trusted doctors",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={outfit.variable}>
      <body className="font-sans">
        {children}
        {/* Not at the top right, where it would cover the account menu */}
        <ToastContainer position="bottom-right" />
      </body>
    </html>
  );
}
