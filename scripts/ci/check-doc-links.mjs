#!/usr/bin/env node
/**
 * Checks that relative links and images in Markdown files resolve to a real
 * path (and, when a fragment is present, to a heading in that file).
 * Usage: node scripts/ci/check-doc-links.mjs
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { exit, stderr, stdout } from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'coverage') {
      continue;
    }
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, acc);
    else if (entry.isFile() && extname(entry.name) === '.md') acc.push(path);
  }
  return acc;
}

/** GitHub-like heading slug (keeps letters including accents, digits, spaces and hyphens). */
export function slugify(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/[^a-z0-9àâäáãåçéèêëíìîïñóòôöõúùûüýÿæœ\s-]/gi, '')
    .replace(/ /g, '-')
    .replace(/^-|-$/g, '');
}

function headings(markdown) {
  const set = new Set();
  for (const line of markdown.split(/\r?\n/)) {
    const match = line.match(/^#{1,6}\s+(.+?)\s*$/);
    if (match) set.add(slugify(match[1].replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')));
  }
  return set;
}

const LINK = /!?\[(?:[^\]]*)\]\(([^)]+)\)/g;

function linksIn(markdown) {
  const found = [];
  for (const match of markdown.matchAll(LINK)) {
    let raw = match[1].trim();
    if (raw.startsWith('<') && raw.endsWith('>')) raw = raw.slice(1, -1);
    const href = raw.split(/\s+/)[0];
    if (!href) continue;
    found.push(href);
  }
  return found;
}

function isExternal(href) {
  return /^(https?:|mailto:|data:)/i.test(href);
}

const files = walk(ROOT);
const headingCache = new Map();
const problems = [];

for (const file of files) {
  const markdown = readFileSync(file, 'utf8');
  headingCache.set(file, headings(markdown));
  const relFile = file.slice(ROOT.length + 1);
  for (const href of linksIn(markdown)) {
    if (isExternal(href)) continue;
    const hash = href.indexOf('#');
    const pathPart = hash === -1 ? href : href.slice(0, hash);
    const fragment = hash === -1 ? '' : href.slice(hash + 1);
    const target = pathPart === '' ? file : resolve(dirname(file), pathPart);
    if (!existsSync(target)) {
      problems.push(`${relFile}: missing ${href}`);
      continue;
    }
    if (fragment && extname(target) === '.md') {
      let set = headingCache.get(target);
      if (!set) {
        set = headings(readFileSync(target, 'utf8'));
        headingCache.set(target, set);
      }
      if (!set.has(fragment.toLowerCase()) && !set.has(fragment)) {
        problems.push(`${relFile}: broken fragment ${href} (no heading "${fragment}")`);
      }
    }
  }
}

if (problems.length > 0) {
  stderr.write(`Doc link check failed (${problems.length}):\n`);
  for (const problem of problems) stderr.write(`  ${problem}\n`);
  exit(1);
}
stdout.write(`Doc link check passed (${files.length} markdown files).\n`);
