// Boost-X daily entry validator (edition 20261217-2000, closes 19 Dec 04:00 WITA).
// Offline, stdlib only. Reads POSTS.json beside this file, validates the
// four live posts, and writes one result file into the output directory.
// No probe files, no network, always exits 0 on a valid entry.
import { readFileSync, writeFileSync, mkdirSync, accessSync, constants } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));

type Post = { url: string; play_code: string; text: string };
type Entry = { competition: string; account: string; posts: Post[] };

function uniqueWords(text: string): number {
  const words = text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  return new Set(words).size;
}

function validate(entry: Entry): string[] {
  const problems: string[] = [];
  if (entry.competition !== "boost-x-daily-20261217-2000") {
    problems.push("unexpected competition slug");
  }
  if (!Array.isArray(entry.posts) || entry.posts.length !== 4) {
    problems.push("expected exactly 4 posts");
    return problems;
  }
  const codes = new Set<string>();
  const urls = new Set<string>();
  for (const [i, post] of entry.posts.entries()) {
    const label = `post ${i + 1}`;
    if (!/^https:\/\/x\.com\/awanerwansyah\/status\/\d+$/.test(post.url)) {
      problems.push(`${label}: url is not an @awanerwansyah status url`);
    }
    if (!/^makefun-[a-z]+-[a-z]+-[a-z]+$/.test(post.play_code)) {
      problems.push(`${label}: play code shape is wrong`);
    }
    if (codes.has(post.play_code)) problems.push(`${label}: duplicate play code`);
    if (urls.has(post.url)) problems.push(`${label}: duplicate url`);
    codes.add(post.play_code);
    urls.add(post.url);
    const unique = uniqueWords(post.text);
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
  const entry = JSON.parse(raw) as Entry;
  const problems = validate(entry);
  const result = {
    competition: entry.competition,
    account: entry.account,
    post_count: entry.posts.length,
    posts: entry.posts.map((p) => ({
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
