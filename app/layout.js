import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Azure Pronuniciation Assessment Tool",
  description: "Application for assessing pronunciation using Azure AI",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="!bg-gradient-to-br !from-gray-950 !via-blue-950 !to-indigo-950 text-white min-h-screen">
        {children}
      </body>
    </html>
  );
}
