import {
  accounts,
  blank,
  type Thread,
  type Account,
  type Workspace,
} from "./mail";
export function seed(now: number): Workspace {
  const threads: Thread[] = [];
  function add(
    id: string,
    from: string,
    subject: string,
    minutes: number,
    label: string,
    body: string,
    flags: Partial<Thread> = {},
    account: Account = accounts[0],
  ) {
    const at = now - minutes * 60000;
    const item = {
      ...blank(account, id),
      subject,
      box: "Inbox" as const,
      labels: [label],
      ...flags,
    };
    const mail = { from, to: account, cc: "", text: body, html: "", at };
    threads.push({ ...item, messages: [mail] });
  }
  add(
    "launch",
    "maya@example.org",
    "Launch week schedule",
    8,
    "Work",
    "Hi Alex,\n\nThe product walkthrough is booked for Thursday at 10 AM in Studio B. We have 30 minutes for the demo and 15 for questions.\n\nCould you walk us through the new onboarding flow? Please send the final slides by Wednesday at noon.\n\nThanks,\nMaya",
    { star: true },
  );
  threads[0]!.messages.unshift({
    from: "alex@example.com",
    to: "maya@example.org",
    cc: "",
    text: "Hi Maya,\n\nI have the first cut of the slides ready. Have we settled on a time for the launch walkthrough?",
    html: "",
    at: now - 1000 * 3600 * 5,
  });
  add(
    "design",
    "leo@example.com",
    "Design review · mobile navigation",
    46,
    "Design",
    "The new navigation prototypes are ready for review. Which version feels clearer on a small screen? I prefer the bottom tabs over the drawer.",
    { unread: true },
  );
  add(
    "train",
    "ines@example.org",
    "Our weekend in Kyoto",
    125,
    "Travel",
    "I booked the 8:40 AM train from Tokyo on Saturday. Meet me by the central gate at 8:15. The guesthouse will hold our bags until check-in.",
    { star: true, unread: true },
  );
  add(
    "notes",
    "ravi@example.net",
    "Research notes and next steps",
    246,
    "Work",
    "Six of the eight people we interviewed asked for keyboard shortcuts. Can we add command search to the next sprint?",
    { unread: true },
  );
  add(
    "ceramics",
    "sam@example.com",
    "Pottery class on Sunday?",
    406,
    "Personal",
    "Two seats just opened up at Cedar Clay. The workshop starts at 2 PM. Should I reserve both seats?",
  );
  add(
    "press",
    "nora@example.net",
    "Print proofs for the field guide",
    1480,
    "Design",
    "The print shop can do a short run of 50 copies. They need a decision on the paper weight by Friday.",
    { unread: true },
  );
  add(
    "hike",
    "kit@example.com",
    "Ridge trail meetup",
    1700,
    "Personal",
    "Let's take the shorter loop this time. Bring a rain jacket and a packed lunch.",
  );
  add(
    "budget",
    "ari@example.com",
    "Studio budget approved",
    2850,
    "Work",
    "Good news, the equipment budget is approved. Please use the studio card for the new microphones.",
    { box: "Done" },
  );
  add(
    "studio",
    "noah@example.net",
    "Portrait session booking",
    32,
    "Work",
    "Can I reserve the north studio for a portrait session next Monday from 3 to 5 PM?",
    { unread: true },
    accounts[1],
  );
  add(
    "studio2",
    "leo@example.com",
    "Spring lookbook",
    400,
    "Design",
    "The client picked the second cover. Let's prepare the print files for Tuesday.",
    {},
    accounts[1],
  );
  threads.push({
    ...blank(accounts[0], "draft"),
    subject: "Coffee next week?",
    draft: {
      to: "kit@example.com",
      cc: "",
      text: "How about Tuesday morning at the corner café?",
      html: "",
      at: now - 3600000,
    },
  });
  return { threads, account: accounts[0] };
}

export function olderMail(account: Account, now: number): Thread[] {
  const archive = [
    [
      "leo@example.com",
      "Workshop recording",
      "The recording of the accessibility workshop is ready. I added captions and timestamps for each exercise.",
    ],
    [
      "ravi@example.net",
      "Volunteer orientation",
      "Orientation starts at 9 AM on Friday. Please bring your badge to the community center.",
    ],
  ] as const;
  return archive.map(([from, subject, text], i) => ({
    ...blank(account, account + "-archive-" + i),
    subject,
    box: "Done",
    messages: [
      {
        from,
        to: account,
        cc: "",
        text,
        html: "",
        at: now - (14 + i) * 86400000,
      },
    ],
  }));
}
