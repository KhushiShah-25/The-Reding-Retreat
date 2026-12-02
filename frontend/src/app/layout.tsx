import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { DM_Sans, Newsreader, Space_Grotesk } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/navbar";
import { AppProvider } from "@/context/AppContext";

const dmSans = DM_Sans({
  variable: "--font-retreat-sans",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-retreat-serif",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-retreat-label",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The Reading Retreat",
  description: "A warm corner of the internet to read, write, and keep thoughtful stories.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${dmSans.variable} ${newsreader.variable} ${spaceGrotesk.variable}`}>
        {process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? (
          <ClerkProvider>
            <AppProvider>
              <Navbar />
              {children}
            </AppProvider>
          </ClerkProvider>
        ) : (
          <AppProvider>
            <Navbar />
            {children}
          </AppProvider>
        )}
      </body>
    </html>
  );
}
