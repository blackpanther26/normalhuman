import { regexes } from "zod/v4/core";

// Split only outside quoted display names, e.g. "Lee, Sam" <sam@example.org>.
function entries(line: string) {
  const parts: string[] = [];
  let start = 0;
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted && char === "\\") i++;
    else if (char === '"') quoted = !quoted;
    else if (!quoted && (char === "," || char === ";")) {
      parts.push(line.slice(start, i));
      start = i + 1;
    }
  }
  return [...parts, line.slice(start)];
}

export function recipients(line: string): string[] {
  if (/[\r\n]/.test(line)) throw Error("Remove line breaks from addresses.");
  if (!line.trim()) return [];
  return entries(line).map((part, i) => {
    const entry = part.trim();
    const named = /^(?:"(?:[^"\\]|\\.)*"\s*|[^"<>@]*)<([^<>]+)>$/.exec(entry);
    const address = named?.[1]?.trim() ?? entry;
    const [local, domain] = address.split("@");
    if (
      !local ||
      !domain?.includes(".") ||
      local.length > 64 ||
      address.length > 254 ||
      local.startsWith(".") ||
      local.endsWith(".") ||
      local.includes("..") ||
      !regexes.html5Email.test(address)
    ) {
      throw Error(
        entry
          ? `Address ${i + 1} is invalid. Use name@example.com and separate addresses with commas.`
          : `Address ${i + 1} is empty. Add an email or remove the extra separator.`,
      );
    }
    return address;
  });
}
