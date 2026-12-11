/* Terminal drills: answer checking and generated exercises.
 *
 * window.TSH.canon(cmd, opts)   -> canonical form of a typed command line
 * window.TSH.sameCmd(a, b, opts)-> true when two command lines are equivalent
 * window.TSH.normOut(text)      -> normalized program output
 * window.TSH.gens               -> generators of fresh exercises
 *
 * Canonical form: the line is split into words the way the shell does it
 * (quotes, backslash escapes, operators such as | > 2> &> ;). Inside each word,
 * characters protected by quoting are written as \c when they are special to the
 * shell, so "*.txt", '*.txt' and \*.txt are equal, but *.txt (expanded by the
 * shell) is different. "$USER" and $USER count as equal; '$USER' does not.
 */
(function () {
  'use strict';

  const SPECIAL = ' \t*?[]$`\\"\'|&;<>(){}~';
  const OPS = ['&>>', '2>>', '&>', '2>', '>>', '||', '&&', '|', '>', '<', ';', '&'];

  function tokenize(line) {
    const s = String(line), n = s.length, toks = [];
    let i = 0;
    while (i < n) {
      const c = s[i];
      if (c === ' ' || c === '\t') { i++; continue; }
      const op = OPS.find(o => s.startsWith(o, i));
      if (op) { toks.push('\u0001' + op); i += op.length; continue; }
      let out = '', quoted = false;
      const lit = ch => { out += SPECIAL.includes(ch) ? '\\' + ch : ch; };
      while (i < n) {
        const ch = s[i];
        if (ch === ' ' || ch === '\t' || '|;<>&'.includes(ch)) break;
        if (ch === "'") {
          const j = s.indexOf("'", i + 1), end = j < 0 ? n : j;
          for (const x of s.slice(i + 1, end)) lit(x);
          quoted = true; i = end + 1; continue;
        }
        if (ch === '"') {
          let j = i + 1;
          while (j < n && s[j] !== '"') {
            if (s[j] === '\\' && j + 1 < n && '"\\$`'.includes(s[j + 1])) { lit(s[j + 1]); j += 2; continue; }
            if (s[j] === '$' || s[j] === '`') out += s[j]; else lit(s[j]);
            j++;
          }
          quoted = true; i = j + 1; continue;
        }
        if (ch === '\\' && i + 1 < n) { lit(s[i + 1]); quoted = true; i += 2; continue; }
        out += ch; i++;
      }
      if (out === '' && quoted) out = "''";
      // a trailing slash on a plain path does not change the meaning
      if (out.length > 1 && out.endsWith('/') && !/(^|[^\\])[*?[]/.test(out)) out = out.replace(/\/+$/, '') || '/';
      toks.push(out);
    }
    return toks;
  }

  // opts.fl: short options written apart or grouped are equivalent (ls -l -a = ls -al)
  // opts.sudo: 'req' when sudo is part of the answer; otherwise a leading sudo is ignored
  function canon(line, opts = {}) {
    let s = String(line).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').trim();
    s = s.replace(/^[^\s@]+@[^\s:]+:[^\s]*[$#]\s+/, '').replace(/^[$#]\s+/, '');
    let t = tokenize(s);
    if (opts.sudo !== 'req') {
      const out = []; let start = true;
      t.forEach(x => { if (start && x === 'sudo') return; out.push(x); start = x.startsWith('\u0001'); });
      t = out;
    }
    if (opts.fl) {
      const out = []; let pos = 0, set = null;
      const flush = () => { if (set) { out.push('-' + Array.from(set).sort().join('')); set = null; } };
      t.forEach(x => {
        if (x.startsWith('\u0001')) { flush(); out.push(x); pos = 0; return; }
        pos++;
        // only the options right after the command word are grouped
        if (pos > 1 && pos < 99 && /^-[A-Za-z]+$/.test(x)) {
          if (!set) set = new Set();
          x.slice(1).split('').forEach(ch => set.add(ch));
          return;
        }
        flush(); out.push(x);
        if (pos > 1) pos = 99;
      });
      flush();
      t = out;
    }
    return t.join('\u0002');
  }
  function sameCmd(a, b, opts) { return canon(a, opts) === canon(b, opts); }

  function normOut(text) {
    const lines = String(text).replace(/\r/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()
        // interactive and login shells prefix errors differently (bash:, -bash:, bash: line 1:)
        .replace(/^-?bash: (line \d+: )?/, 'bash: '));
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    while (lines.length && lines[0] === '') lines.shift();
    return lines.join('\n');
  }

  // ------------------------------------------------------------------
  // Permission helpers (shared by the chmod generators)
  // ------------------------------------------------------------------
  const pstr = oct => String(oct).split('').map(d => ((+d & 4) ? 'r' : '-') + ((+d & 2) ? 'w' : '-') + ((+d & 1) ? 'x' : '-')).join('');
  const poct = str => [0, 3, 6].map(i => (str[i] !== '-' ? 4 : 0) + (str[i + 1] !== '-' ? 2 : 0) + (str[i + 2] !== '-' ? 1 : 0)).join('');
  // applies a chmod mode (octal or symbolic) to a 9-character permission string; null if invalid
  function applyMode(perm, mode) {
    if (/^0?[0-7]{3}$/.test(mode)) return pstr(mode.slice(-3));
    const sets = [0, 3, 6].map(i => new Set(perm.slice(i, i + 3).replace(/-/g, '')));
    for (const cl of mode.split(',')) {
      const m = /^([ugoa]*)([+=-])([rwx]*)$/.exec(cl);
      if (!m) return null;
      const who = !m[1] || m[1].includes('a') ? 'ugo' : m[1];
      who.split('').forEach(w => {
        const s = sets['ugo'.indexOf(w)];
        if (m[2] === '=') s.clear();
        m[3].split('').forEach(b => { if (m[2] === '-') s.delete(b); else s.add(b); });
      });
    }
    return sets.map(s => 'rwx'.split('').map(b => s.has(b) ? b : '-').join('')).join('');
  }
  // reads "chmod [-R] MODE FILE" typed by the user
  function parseChmod(line) {
    const t = canon(line).split('\u0002');
    if (t[0] !== 'chmod') return null;
    let k = 1; const flags = [];
    while (t[k] && /^-[A-Za-z]+$/.test(t[k])) flags.push(t[k++]);
    if (t.length !== k + 2) return null;
    return { flags, mode: t[k], file: t[k + 1] };
  }

  // ------------------------------------------------------------------
  // Generators. Each returns a drill object; grade(input) is used instead of
  // a list of accepted answers when several syntaxes are valid.
  // ------------------------------------------------------------------
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const sample = (arr, k) => arr.slice().sort(() => Math.random() - 0.5).slice(0, k);
  const PERMS = ['644', '600', '755', '750', '700', '640', '664', '775', '711', '444', '660', '751', '754', '705'];
  const FILES = ['report.txt', 'backup.sh', 'notes.md', 'deploy.sh', 'data.csv'];

  function symFor(target) {
    const p = pstr(target), part = i => p.slice(i, i + 3).replace(/-/g, '');
    return `u=${part(0)},g=${part(3)},o=${part(6)}`;
  }

  const gens = {
    // any chmod syntax that produces the target permissions is accepted
    'chmod-any': {
      m: 'perms', title: 'chmod to a target permission set', make() {
        let a, b; do { a = pick(PERMS); b = pick(PERMS); } while (a === b);
        const f = pick(FILES);
        return {
          t: 'cmd', l: 2,
          q: `${f} currently has the permissions shown. Change them to exactly -${pstr(b)}. Any valid chmod syntax (numeric or symbolic) is accepted.`,
          ctx: `$ ls -l ${f}\n-${pstr(a)} 1 student student 1024 May 2 16:01 ${f}`,
          grade: line => {
            const c = parseChmod(line);
            if (!c || c.flags.length || c.file !== f) return false;
            return applyMode(pstr(a), c.mode) === pstr(b);
          },
          show: [`chmod ${b} ${f}`, `chmod ${symFor(b)} ${f}`],
          res: `$ ls -l ${f}\n-${pstr(b)} 1 student student 1024 May 2 16:01 ${f}`,
          e: 'Numeric mode: r=4, w=2, x=1, one digit each for owner, group and others. Symbolic mode: who (u, g, o, a), operator (+ adds, - removes, = sets exactly) and permissions; separate clauses with commas.'
        };
      }
    },
    // numeric mode only
    'chmod-octal': {
      m: 'perms', title: 'numeric chmod', make() {
        const b = pick(PERMS), f = pick(FILES);
        return {
          t: 'cmd', l: 1,
          q: `Using NUMERIC mode, give ${f} the permissions ${pstr(b)}.`,
          grade: line => { const c = parseChmod(line); return !!c && !c.flags.length && c.file === f && /^0?[0-7]{3}$/.test(c.mode) && c.mode.slice(-3) === b; },
          show: [`chmod ${b} ${f}`],
          e: `rwx = 7, rw- = 6, r-x = 5, r-- = 4, -wx = 3, -w- = 2, --x = 1, --- = 0. ${pstr(b)} = ${b}.`
        };
      }
    },
    // predict the permission string after a symbolic chmod
    'chmod-predict': {
      m: 'perms', title: 'predict ls -l after chmod', make() {
        const a = pick(PERMS), f = pick(FILES);
        const clause = () => pick(['u', 'g', 'o', 'a', 'go', 'ug']) + pick(['+', '-', '=']) + pick(['x', 'w', 'r', 'rw', 'rx', 'wx', 'rwx']);
        let spec, res;
        do { spec = Math.random() < 0.5 ? clause() : clause() + ',' + clause(); res = applyMode(pstr(a), spec); } while (res === pstr(a));
        return {
          t: 'ans', l: 2,
          q: `What permission string (10 characters, as shown by ls -l) does ${f} have after these commands?`,
          ctx: `$ ls -l ${f}\n-${pstr(a)} 1 student student 1024 May 2 16:01 ${f}\n$ chmod ${spec} ${f}`,
          a: ['-' + res],
          e: '+ adds, - removes and = sets exactly the listed permissions for the given classes; classes that are not mentioned stay as they were.'
        };
      }
    },
    // cd sequence -> pwd output
    'cd-pwd': {
      m: 'nav', title: 'cd and pwd', make() {
        const HOME = '/home/student';
        const walk = (cur, step) => {
          let parts;
          if (step === '' || step === '~') return HOME;
          if (step.startsWith('~/')) parts = (HOME + step.slice(1)).split('/');
          else if (step.startsWith('/')) parts = step.split('/');
          else parts = (cur === '/' ? '' : cur).split('/').concat(step.split('/'));
          const out = [];
          parts.forEach(p => { if (!p || p === '.') return; if (p === '..') out.pop(); else out.push(p); });
          return '/' + out.join('/');
        };
        const start = pick(['/home/student/Documents/Reports', '/etc/systemd/system', '/usr/share/doc', '/var/log/apt', '/etc/udev/rules.d', '/usr/local/bin']);
        const STEPS = ['..', '../..', '../../..', 'docs', '../lib', '../../share', '/tmp', '/var/log', '~', '~/Downloads', '', '.', './backup', '/'];
        const steps = Array.from({ length: rnd(2, 4) }, () => pick(STEPS));
        let cur = start; steps.forEach(s => { cur = walk(cur, s); });
        return {
          t: 'out', l: 2,
          q: 'Every directory involved exists. Type exactly what the last command prints.',
          ctx: `$ pwd\n${start}\n` + steps.map(s => `$ cd${s ? ' ' + s : ''}`).join('\n'),
          cmd: 'pwd', a: [cur],
          e: '.. is the parent, . the current directory. A path that starts with / is absolute; ~ and a bare cd lead to the home directory (/home/student). cd .. in / stays in /.'
        };
      }
    },
    // head and tail on a numbered file
    'head-tail': {
      m: 'text', title: 'head and tail ranges', make() {
        const N = rnd(12, 18);
        const kind = rnd(0, 3);
        let cmd, a, b;
        if (kind === 0) { const n = pick([2, 3, 4]); cmd = `head -n ${n} items.txt`; a = 1; b = n; }
        else if (kind === 1) { const n = pick([2, 3, 4]); cmd = `tail -n ${n} items.txt`; a = N - n + 1; b = N; }
        else if (kind === 2) { const x = rnd(5, 9), y = rnd(2, 3); cmd = `head -n ${x} items.txt | tail -n ${y}`; a = x - y + 1; b = x; }
        else { const x = rnd(5, 9), y = rnd(2, 3); cmd = `tail -n ${x} items.txt | head -n ${y}`; a = N - x + 1; b = N - x + y; }
        const name = i => 'item' + String(i).padStart(2, '0');
        return {
          t: 'out', l: 2,
          q: `items.txt has ${N} lines: item01, item02, ... item${N}. Type exactly what the command prints.`,
          ctx: `$ wc -l items.txt\n${N} items.txt`, cmd,
          a: [Array.from({ length: b - a + 1 }, (_, i) => name(a + i)).join('\n')],
          e: 'head prints the first lines and tail the last ones (10 by default, -n N changes it). In a pipe, the second command only sees what the first one printed.'
        };
      }
    },
    // glob expansion shown with echo
    'glob-echo': {
      m: 'glob', title: 'glob expansion', make() {
        const SETS = [
          { f: ['file1.txt', 'file2.txt', 'file3.txt', 'file10.txt', 'filea.txt', 'fileb.txt', 'file1.log', 'myfile1.txt'],
            p: ['file?.txt', 'file[1-3].txt', 'file[!1-3].txt', 'file[[:digit:]].txt', 'file1*', '*1.txt', 'file[a-z].txt', 'file??.txt', '*.log', 'file[^ab].txt'] },
          { f: ['question1', 'question13', 'question14', 'question2012', 'question23', 'star10', 'star1100', 'star2013'],
            p: ['question1?', 'question?3', 'star1*', 'star2*3', 'question[12]*', '*1?', 'star??', 'question[!1]*', 'q*3', '*0'] },
          { f: ['log_a_2017.txt', 'log_b_2018.txt', 'log_3_2017.txt', 'log_c_2007.txt', 'log_d_201a.txt', 'log_f_2017.csv'],
            p: ['log_[a-z]_201?.txt', 'log_?_2017.*', 'log_[[:digit:]]_*', 'log_[^a-c]_*.txt', 'log_*_20?7.txt', 'log_[a-z]_*.csv'] }
        ];
        const re = p => {
          let s = '^';
          for (let i = 0; i < p.length; i++) {
            const ch = p[i];
            if (ch === '*') s += '.*';
            else if (ch === '?') s += '.';
            else if (ch === '[') {
              let j = i + 1, body = '';
              if (p[j] === '!' || p[j] === '^') { body += '^'; j++; }
              while (p[j] !== ']') {
                if (p.startsWith('[:', j)) { const e = p.indexOf(':]', j); body += { digit: '0-9', alpha: 'A-Za-z', lower: 'a-z', upper: 'A-Z', alnum: 'A-Za-z0-9' }[p.slice(j + 2, e)]; j = e + 2; }
                else { body += p[j]; j++; }
              }
              s += '[' + body + ']'; i = j;
            } else s += ch.replace(/[.+^${}()|\\]/g, '\\$&');
          }
          return new RegExp(s + '$');
        };
        const set = pick(SETS), pat = pick(set.p);
        const hit = set.f.filter(f => re(pat).test(f)).sort();
        return {
          t: 'out', l: 3,
          q: 'The directory contains only the files listed. Type exactly what echo prints (the shell expands the pattern and sorts the names).',
          ctx: `$ ls\n${set.f.slice().sort().join('  ')}`, cmd: `echo ${pat}`,
          a: [hit.length ? hit.join(' ') : pat],
          e: '* matches any characters (even none), ? exactly one, [...] one character from a set or range, [!...] or [^...] one character NOT in the set. When nothing matches, Bash leaves the pattern unchanged, so echo prints it literally.'
        };
      }
    },
    // cut on a CSV file
    'cut-csv': {
      m: 'text', title: 'cut fields', make() {
        const people = sample([['Anna', 'anna@example.com', '25', 'Lisbon'], ['Frank', 'frank@example.com', '30', 'Tokio'], ['Carla', 'carla@example.com', '28', 'Berlin'], ['Omar', 'omar@example.com', '41', 'Cairo'], ['Lena', 'lena@example.com', '35', 'Oslo']], 3);
        const rows = [['name', 'email', 'age', 'city']].concat(people);
        const f = sample([1, 2, 3, 4], rnd(1, 2)).sort();
        return {
          t: 'out', l: 2,
          q: 'Type exactly what the cut command prints.',
          ctx: `$ cat users.csv\n${rows.map(r => r.join(',')).join('\n')}`, cmd: `cut -d "," -f ${f.join(',')} users.csv`,
          a: [rows.map(r => f.map(i => r[i - 1]).join(',')).join('\n')],
          e: '-d sets the delimiter, -f selects fields counted from 1; with several fields the delimiter is kept between them. The header is an ordinary line.'
        };
      }
    },
    // hard and symbolic link counts
    'link-count': {
      m: 'links', title: 'hard link count', make() {
        const hard = rnd(1, 3), soft = rnd(0, 2), rm = Math.random() < 0.4;
        const cmds = ['$ echo data > target.txt'];
        for (let i = 1; i <= hard; i++) cmds.push(`$ ln target.txt hard${i}.txt`);
        for (let i = 1; i <= soft; i++) cmds.push(`$ ln -s target.txt soft${i}.txt`);
        if (rm) cmds.push('$ rm hard1.txt');
        return {
          t: 'ans', l: 2,
          q: 'What number does ls -l show in the link count column of target.txt after these commands?',
          ctx: cmds.join('\n'), a: [String(1 + hard - (rm ? 1 : 0))],
          e: 'Every file starts with a link count of 1; each hard link adds 1 and removing one of the names subtracts 1. Symbolic links point to the name and do not change the count.'
        };
      }
    },
    // exit status of a script
    'exit-code': {
      m: 'script', title: 'arguments and exit status', make() {
        const A = rnd(1, 3), B = A + rnd(1, 3), W = pick(['start', 'go', 'run']);
        const arg = pick(['', W, 'stop', W.toUpperCase()]);
        const code = `#!/bin/bash\nif [ $# -lt 1 ]; then\n  echo "missing argument"\n  exit ${A}\nfi\nif [ "$1" = "${W}" ]; then\n  echo "ok"\n  exit 0\nfi\necho "unknown: $1"\nexit ${B}`;
        const [o, s] = !arg ? ['missing argument', A] : arg === W ? ['ok', 0] : [`unknown: ${arg}`, B];
        return {
          t: 'out', l: 3,
          q: 'Type exactly what the last two commands print.',
          ctx: `$ cat run.sh\n${code}`, cmd: `./run.sh${arg ? ' ' + arg : ''}\n$ echo $?`,
          a: [`${o}\n${s}`],
          e: '$# is the number of arguments and $? the exit status of the last command. exit ends the script at once; 0 means success. The = comparison is case-sensitive.'
        };
      }
    }
  };

  window.TSH = { tokenize, canon, sameCmd, normOut, applyMode, pstr, poct, parseChmod, gens };
})();
