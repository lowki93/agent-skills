import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const skillsRoot = import.meta.dir;

const findSkillFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return findSkillFiles(path);
    return entry.name === 'SKILL.md' ? [path] : [];
  });

const splitSkill = (path: string) => {
  const match = readFileSync(path, 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`${path}: no frontmatter`);
  return { frontmatter: match[1], body: match[2] };
};

describe('skills.sh scan: Snyk E004', () => {
  // Remove `.failing` once agentic-implement stops advertising --override-escalations (T2).
  test.failing('every --flag in an argument-hint is explained in the skill body', () => {
    const unexplained = findSkillFiles(skillsRoot).flatMap((path) => {
      const { frontmatter, body } = splitSkill(path);
      const hint = frontmatter.match(/^argument-hint:\s*(.*)$/m)?.[1] ?? '';
      return [...hint.matchAll(/--[a-z][a-z-]*/g)]
        .map((flag) => flag[0])
        .filter((flag) => !body.includes(flag))
        .map((flag) => `${relative(skillsRoot, path)}: ${flag}`);
    });

    expect(unexplained).toEqual([]);
  });
});

describe('skills.sh scan: Socket anomaly', () => {
  // Remove `.failing` once agentic-babysit-pr gates the merge on the user's yes (T3).
  test.failing('agentic-babysit-pr names agentic.ts merge only with the user\'s explicit yes', () => {
    const path = join(skillsRoot, 'flow/agentic-babysit-pr/SKILL.md');
    const mergeLines = readFileSync(path, 'utf8')
      .split('\n')
      .filter((line) => line.includes('agentic.ts merge'));
    const ungated = mergeLines.filter((line) => !/\b(yes|approv|explicit)/i.test(line));

    expect(mergeLines.length).toBeGreaterThan(0);
    expect(ungated).toEqual([]);
  });
});
