import "@/styles/globals.css";
import "@/styles/mail-controls.css";
import "@/styles/reader.css";
import "@/styles/rich-text.css";
import "@/styles/panels.css";
import "@/styles/login.css";
import "@/styles/gmail.css";
import "@/styles/message-list.css";
import "@/styles/composer.css";
import "@/styles/responsive.css";
import { GeistSans } from "geist/font/sans";
import { type Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
export const metadata: Metadata = {
  title: "NormalHuman · Gmail",
  description:
    "Gmail with on-device search and optional Cloudflare writing assistance.",
  icons: { icon: "/gold.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={GeistSans.variable}>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
