// Curated third-party Claude Code skills that pair well with agent-lean.
// All entries must be MIT (or equivalently permissive) and actively maintained.
// PRs welcome to add more.

const SKILLS = {
  caveman: {
    source: 'JuliusBrussee/caveman',
    description:
      'Output-side compression: Claude replies in terse, caveman-style sentences. ~65% fewer output tokens.',
    license: 'MIT',
    files: [
      {
        url: 'https://raw.githubusercontent.com/JuliusBrussee/caveman/main/skills/caveman/SKILL.md',
        dest: 'caveman/SKILL.md',
      },
    ],
    homepage: 'https://github.com/JuliusBrussee/caveman',
  },
  'caveman-compress': {
    source: 'JuliusBrussee/caveman',
    description:
      'Compression skill with Python scripts for benchmarking output token reduction.',
    license: 'MIT',
    files: [
      {
        url: 'https://raw.githubusercontent.com/JuliusBrussee/caveman/main/skills/compress/SKILL.md',
        dest: 'caveman-compress/SKILL.md',
      },
    ],
    homepage: 'https://github.com/JuliusBrussee/caveman',
  },
};

module.exports = { SKILLS };
