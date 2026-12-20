import Link from "next/link";
export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-6 py-16 leading-relaxed">
      <h1 className="text-3xl font-semibold">NormalHuman privacy</h1>
      <p>
        NormalHuman uses Google Identity Services and Gmail access to show your
        account, read threads and attachments, manage labels and drafts, and
        send messages you approve. Gmail is authoritative. The app cannot
        permanently delete received mail. Opening an unread conversation marks
        it read in Gmail. Use Mark unread to reverse that change.
      </p>
      <p>
        When cloud AI is enabled, NormalHuman’s server exchanges a one-time
        Google sign-in code for tokens, checks your verified email and Gmail
        permission, and returns a short-lived AI session and Gmail access token
        to your browser. It does not store Google credentials. Without cloud AI,
        the browser obtains Gmail access directly. Mail requests go directly to
        Google. To restore a valid login after a reload, this tab encrypts the
        access token and any AI session together in session storage. The
        non-exportable key lives in IndexedDB. Signing out removes the saved
        session and key. No refresh token is stored. A local IndexedDB search
        cache includes subject, participants, flags, timestamps, text excerpts
        and optional vectors for up to 240 threads. It survives closing a tab.
        Sign out to erase it. On shared computers, clear site data before
        leaving.
      </p>
      <p>
        Guest mode stores sample mail, drafts and simulated sends in this
        browser. Reset guest clears changes for both sample accounts. Guest
        search runs in memory. Writing suggestions use local templates.
      </p>
      <p>
        Formatted email opens in a restricted viewer. Embedded images may load
        from Gmail. External images stay blocked until you choose Show images
        for a message or enable images for the current session. Image hosts can
        then receive your IP address and recognize a unique image URL, which can
        tell a sender when you opened their email.
      </p>
      <p>
        Keyword and semantic search run locally. Gmail search sends your query
        to Google. Summaries, inbox questions, suggested drafts, replies and
        autocomplete can use Cloudflare Workers AI. Each request lets you edit
        the excerpts and instructions before choosing Send to Cloudflare. You
        can use local rules or cancel instead. Remove anything you do not want
        to share, including personal details in quoted messages.
      </p>
      <p>
        NormalHuman’s server checks the signed session and connected email
        address for each AI request. It forwards only the reviewed text and task
        instructions to Cloudflare. Attachments, the search index and Google
        tokens are excluded. NormalHuman does not log prompts or responses. It
        keeps temporary usage counters in memory. Hosting services may process
        request metadata.
      </p>
      <p>
        We do not sell Gmail data or use it to train models. Cloudflare
        describes its standard inference as having no model training or content
        retention after processing, subject to limited exceptions. See{" "}
        <a
          className="underline"
          href="https://developers.cloudflare.com/workers-ai/platform/data-usage/"
        >
          Cloudflare’s data policy
        </a>
        . AI suggestions require review. Generating a suggestion never saves a
        draft or sends an email.
      </p>
      <p>
        Disconnect in the mailbox to revoke access or use{" "}
        <a
          className="underline"
          href="https://myaccount.google.com/connections"
        >
          Google Account connections
        </a>
        . NormalHuman’s use of Google data follows the{" "}
        <a
          className="underline"
          href="https://developers.google.com/terms/api-services-user-data-policy"
        >
          Google API Services User Data Policy
        </a>
        , including Limited Use requirements.
      </p>
      {process.env.NEXT_PUBLIC_SUPPORT_EMAIL && (
        <p>Contact {process.env.NEXT_PUBLIC_SUPPORT_EMAIL}</p>
      )}
      <Link className="block underline" href="/">
        Return to NormalHuman
      </Link>
    </main>
  );
}
