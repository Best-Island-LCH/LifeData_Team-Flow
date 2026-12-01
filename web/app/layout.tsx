import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";

const noto = Noto_Sans_KR({
  variable: "--font-noto",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "가는길 쿠폰 · 사장님",
  description: "가게 근처를 지나는 운전자 중 들를 것 같은 손님에게만 쿠폰 알림을 보내는 서비스 (데모)",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className={`${noto.variable} antialiased`}>{children}</body>
    </html>
  );
}
