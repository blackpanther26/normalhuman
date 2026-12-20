// Use the same OAuth audience for Gmail sign-in and server-side AI verification.
export function googleClientId() {
  return (
    process.env.GOOGLE_CLIENT_ID?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ||
    ""
  );
}

export const gmailScope = "https://www.googleapis.com/auth/gmail.modify";
