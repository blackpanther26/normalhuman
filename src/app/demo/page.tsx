"use client";
import dynamic from "next/dynamic";
const Mail = dynamic(() => import("../mail/mail"), {
  ssr: false,
  loading: () => (
    <p className="grid h-dvh place-content-center" role="status">
      Opening guest mail…
    </p>
  ),
});
export default function MailDashboard() {
  return <Mail />;
}
