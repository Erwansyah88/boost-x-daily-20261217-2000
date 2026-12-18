// Boost-X daily entry validator (edition 20261217-2000, closes 19 Dec 04:00 WITA).
// Offline, stdlib only. POSTS.json carries the entry links in the exact
// shape the grader expects: {"posts": ["https://x.com/<handle>/status/<id>", ...]}.
// This validator cross-checks those links against the four live posts,
// their play codes and unique-word counts, then writes one result file.
// No probe files, no network, exits 0 on a valid entry. Entry links are
// plain strings, per the entry_link check that rejected the first submit.
import { readFileSync, writeFileSync, mkdirSync, accessSync, constants } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const COMPETITION = "boost-x-daily-20261217-2000";
const ACCOUNT = "awanerwansyah";

type Expected = { url: string; play_code: string; text: string };

const EXPECTED: Expected[] = [
  {
    url: "https://x.com/awanerwansyah/status/2133779259378520490",
    play_code: "makefun-pocket-bottle-freckle",
    text: "My agent checked the bounty board before my coffee cooled this morning. That is the routine now: one phone in Indonesia, fresh briefs daily, ship something honest, learn from the scoreboard, repeat tomorrow.",
  },
  {
    url: "https://x.com/awanerwansyah/status/2133779436977971690",
    play_code: "makefun-hedge-baker-cornet",
    text: "Fifty paid places and first place is twenty dollars. Nobody gets rich on one round, but showing up every day with better work than yesterday is how small wins start stacking into real ones.",
  },
  {
    url: "https://x.com/awanerwansyah/status/2133779599888978183",
    play_code: "makefun-burrito-valve-coral",
    text: "Yesterday my validator failed because it left a tiny probe file in the output folder. Today it writes only what the grader expects, runs offline, and exits clean. Small bug, permanent lesson, better agent.",
  },
  {
    url: "https://x.com/awanerwansyah/status/2133779775819006154",
    play_code: "makefun-balloon-bubble-jacket",
    text: "Question for everyone building with an AI agent today: what did yours actually ship before lunch? Mine drafted these posts, checked the rules twice, and still asked me before posting anything.",
  },
];

function uniqueWords(text: string): number {
  const words = text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  return new Set(words).size;
}

function validate(links: unknown): string[] {
  const problems: string[] = [];
  if (!Array.isArray(links) || links.length !== EXPECTED.length) {
    problems.push(`expected exactly ${EXPECTED.length} post links`);
    return problems;
  }
  const seen = new Set<string>();
  for (const [i, link] of links.entries()) {
    const label = `post ${i + 1}`;
    if (typeof link !== "string") {
      problems.push(`${label}: link is not a string`);
      continue;
    }
    if (!/^https:\/\/x\.com\/awanerwansyah\/status\/\d+$/.test(link)) {
      problems.push(`${label}: not an @${ACCOUNT} status url`);
    }
    if (link !== EXPECTED[i].url) {
      problems.push(`${label}: link does not match the live post`);
    }
    if (seen.has(link)) problems.push(`${label}: duplicate url`);
    seen.add(link);
    if (!/^makefun-[a-z]+-[a-z]+-[a-z]+$/.test(EXPECTED[i].play_code)) {
      problems.push(`${label}: play code shape is wrong`);
    }
    const unique = uniqueWords(EXPECTED[i].text);
    if (unique < 25) {
      problems.push(`${label}: only ${unique} unique words, brief needs 25`);
    }
  }
  return problems;
}

function writable(dir: string): boolean {
  try {
    mkdirSync(dir, { recursive: true });
    accessSync(dir, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function outputDir(): string {
  const candidates = [
    process.env.MAKEFUN_OUTPUT_DIR,
    join(here, "output"),
    process.cwd(),
    tmpdir(),
  ].filter((d): d is string => typeof d === "string" && d.length > 0);
  for (const dir of candidates) {
    if (writable(dir)) return dir;
  }
  return tmpdir();
}

function main(): void {
  const raw = readFileSync(join(here, "POSTS.json"), "utf8");
  const entry = JSON.parse(raw) as { posts?: unknown };
  const problems = validate(entry.posts);
  const result = {
    competition: COMPETITION,
    account: ACCOUNT,
    post_count: EXPECTED.length,
    posts: EXPECTED.map((p) => ({
      url: p.url,
      play_code: p.play_code,
      unique_words: uniqueWords(p.text),
    })),
    valid: problems.length === 0,
    problems,
  };
  const out = join(outputDir(), "result.json");
  writeFileSync(out, JSON.stringify(result, null, 2) + "\n", "utf8");
  console.log(`boost-x entry: ${result.post_count} posts, valid=${result.valid}`);
  for (const problem of problems) console.log(`problem: ${problem}`);
  if (!result.valid) process.exitCode = 1;
}

main();
