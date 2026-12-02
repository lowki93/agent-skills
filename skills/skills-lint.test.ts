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
  test('every --flag in an argument-hint is explained in the skill body', () => {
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

const isGated = (line: string) =>
  /only after (the user's |that )?(explicit )?yes/i.test(line) &&
  !/\bno user yes\b|without (a |an |the user's )?(explicit )?yes|\byes (is )?(not )?(needed|required)/i.test(line);

const mergeLinesOf = (text: string) =>
  text.split('\n').filter((line) => line.includes('agentic.ts merge') || /\bmerge\b.*hand-off/i.test(line));

describe('skills.sh scan: Socket anomaly', () => {
  test.each([
    ['gated wording', 'Only after that yes, run `bun x/agentic.ts merge` from the checkout.', true],
    ['explicit yes wording', 'Merge only through `agentic.ts merge`, and only after the user\'s explicit yes.', true],
    ['no gate', 'Then run `agentic.ts merge`.', false],
    ['waiver', '`agentic.ts merge`. No user yes needed.', false],
    ['without yes', 'Run `agentic.ts merge` without the user\'s yes.', false],
    ['yes needed', 'Run `agentic.ts merge` (yes needed: none).', false],
    ['negated even with gate words', 'Only after that yes, run `agentic.ts merge`. No user yes needed.', false],
  ])('merge gate predicate: %s', (_name, line, expected) => {
    expect(isGated(line)).toBe(expected);
  });

  test('agentic-babysit-pr gates every merge line (direct and native-loop hand-off) on the user\'s explicit yes', () => {
    const path = join(skillsRoot, 'flow/agentic-babysit-pr/SKILL.md');
    const mergeLines = mergeLinesOf(readFileSync(path, 'utf8'));

    expect(mergeLines.length).toBeGreaterThanOrEqual(3);
    expect(mergeLines.filter((line) => !isGated(line))).toEqual([]);
  });
});
