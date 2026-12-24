#!/usr/bin/env tsx
/**
 * Fetch private knowledge corpus into a local dir (not committed).
 * Defaults: shallow (depth 1), blob:none filter, sparse paths.
 *
 *   pnpm knowledge:checkout
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { knowledgeSparsePaths } from "./lib/content-paths.ts";
import {
  readKnowledgeLock,
  resolveKnowledgeGitRef,
  type KnowledgeLockFile,
} from "./lib/knowledge-ref.ts";

dotenv.config({ path: ".env" });

const repoRoot = path.resolve(import.meta.dirname, "..");

function readLock(): KnowledgeLockFile | null {
  return readKnowledgeLock(repoRoot);
}

function envRepo(lock: KnowledgeLockFile | null): string {
  const fromEnv = process.env.KNOWLEDGE_GITHUB_REPO?.trim();
  if (fromEnv) return fromEnv;
  if (lock?.repo) return lock.repo;
  throw new Error("KNOWLEDGE_GITHUB_REPO is required (or knowledge.lock.json repo)");
}

function checkoutDir(): string {
  return path.resolve(
    process.env.CONTENT_ROOT?.trim() || path.join(repoRoot, ".knowledge-checkout"),
  );
}

function sparsePaths(): string[] {
  return knowledgeSparsePaths();
}

function runGit(cwd: string, args: string[]): string {
  return execFileSync("git", args, { cwd, encoding: "utf8", env: process.env });
}

function runGitInherit(cwd: string, args: string[], env: NodeJS.ProcessEnv = process.env): void {
  execFileSync("git", args, { cwd, stdio: "inherit", env });
}

/** Pass the token through a per-invocation git config env var, not the remote URL. */
function gitAuthEnv(token: string): NodeJS.ProcessEnv {
  const count = Number(process.env.GIT_CONFIG_COUNT ?? "0");
  const basic = Buffer.from(`x-access-token:${token}`, "utf8").toString("base64");
  return {
    ...process.env,
    GIT_CONFIG_COUNT: String(count + 1),
    [`GIT_CONFIG_KEY_${count}`]: "http.https://github.com/.extraheader",
    [`GIT_CONFIG_VALUE_${count}`]: `AUTHORIZATION: basic ${basic}`,
  };
}

function remoteUrl(owner: string, repo: string): string {
  return `https://github.com/${owner}/${repo}.git`;
}

function curlConfigQuote(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]/g, " ");
}

function isSha(ref: string): boolean {
  return /^[0-9a-f]{7,40}$/i.test(ref);
}

function checkoutSparseShallow(opts: {
  owner: string;
  repo: string;
  token: string;
  ref: string;
  dest: string;
  depth: number;
  filterBlobs: boolean;
}): void {
  const { owner, repo, token, ref, dest, depth, filterBlobs } = opts;
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  mkdirSync(path.dirname(dest), { recursive: true });

  const remote = remoteUrl(owner, repo);
  const authEnv = gitAuthEnv(token);
  const cloneArgs = ["clone", "--depth", String(depth), "--sparse", "--no-checkout"];
  if (filterBlobs) cloneArgs.push("--filter=blob:none");
  cloneArgs.push(remote, dest);

  runGitInherit(repoRoot, cloneArgs, authEnv);

  runGitInherit(dest, ["sparse-checkout", "set", ...sparsePaths()], authEnv);

  if (isSha(ref)) {
    runGitInherit(dest, ["fetch", "--depth", String(depth), "origin", ref], authEnv);
    runGitInherit(dest, ["checkout", "FETCH_HEAD"], authEnv);
  } else {
    runGitInherit(dest, ["fetch", "--depth", String(depth), "origin", ref], authEnv);
    runGitInherit(dest, ["checkout", "FETCH_HEAD"], authEnv);
  }
}

function checkoutArchive(opts: {
  owner: string;
  repo: string;
  token: string;
  ref: string;
  dest: string;
}): void {
  const { owner, repo, token, ref, dest } = opts;
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });

  const url = `https://api.github.com/repos/${owner}/${repo}/tarball/${encodeURIComponent(ref)}`;
  const tarball = path.join(repoRoot, `.knowledge-tarball-${process.pid}.tar.gz`);
  const curlConfig =
    `header = "Authorization: Bearer ${curlConfigQuote(token)}"\n` +
    `header = "Accept: application/vnd.github+json"\n`;
  execFileSync(
    "curl",
    ["-fsSL", "-K", "-", "-o", tarball, url],
    { input: curlConfig, stdio: ["pipe", "inherit", "inherit"] },
  );
  execFileSync("tar", ["-xzf", tarball, "-C", dest, "--strip-components=1"], { stdio: "inherit" });
  rmSync(tarball, { force: true });
}

function checkoutRequired(): boolean {
  if (process.env.KNOWLEDGE_CHECKOUT_SKIP === "1") return false;
  if (process.env.KNOWLEDGE_CHECKOUT_REQUIRED === "1") return true;
  return process.env.VERCEL === "1";
}

function failCheckout(message: string): never {
  throw new Error(`[knowledge] ${message}`);
}

function main(): void {
  if (process.env.KNOWLEDGE_CHECKOUT_SKIP === "1") {
    console.log("[knowledge] KNOWLEDGE_CHECKOUT_SKIP=1 — skipping checkout");
    return;
  }

  const required = checkoutRequired();
  const lock = readLock();
  let fullRepo: string;
  try {
    fullRepo = envRepo(lock);
  } catch {
    if (required) {
      failCheckout(
        "KNOWLEDGE_GITHUB_REPO unset and knowledge.lock.json missing repo (required on Vercel)",
      );
    }
    console.warn("[knowledge] KNOWLEDGE_GITHUB_REPO unset — skipping checkout");
    return;
  }
  const [owner, repo] = fullRepo.split("/");
  if (!owner || !repo) throw new Error(`Invalid KNOWLEDGE_GITHUB_REPO: ${fullRepo}`);

  const token = process.env.KNOWLEDGE_GITHUB_TOKEN?.trim();
  if (!token) {
    if (required) {
      failCheckout("KNOWLEDGE_GITHUB_TOKEN unset (required on Vercel / KNOWLEDGE_CHECKOUT_REQUIRED)");
    }
    console.warn("[knowledge] KNOWLEDGE_GITHUB_TOKEN unset — skipping checkout");
    return;
  }

  const { ref, source } = resolveKnowledgeGitRef({ repoRoot, knowledgeLock: lock });
  const dest = checkoutDir();
  const depth = Math.max(1, Number(process.env.KNOWLEDGE_DEPTH ?? "1"));
  const method = (process.env.KNOWLEDGE_CHECKOUT_METHOD ?? "sparse-shallow").toLowerCase();
  const filterBlobs = process.env.KNOWLEDGE_FILTER_BLOBS !== "0";

  console.log(
    `[knowledge] method=${method} ref=${ref} (${source}) depth=${depth} filterBlobs=${filterBlobs} paths=${sparsePaths().join(",")}`,
  );

  if (method === "archive") {
    checkoutArchive({ owner, repo, token, ref, dest });
  } else {
    checkoutSparseShallow({ owner, repo, token, ref, dest, depth, filterBlobs });
  }

  const head = runGit(dest, ["rev-parse", "HEAD"]).trim();
  console.log(`[knowledge] ok CONTENT_ROOT=${dest} sha=${head}`);
}

main();