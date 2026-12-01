"""Wraps each chart element's `renderXxx(root, …)` draw call with the motion hooks:

    const snap = this.motion.before(root);
    renderXxx(root, { … });
    this.motion.after(root, snap);

Usage: python3 -I scripts/wrap-motion.py <element.ts> <renderFunctionName> [...more pairs]
Idempotent: files that already call this.motion.after are skipped.
"""
import re
import sys

pairs = sys.argv[1:]
for path, fn in zip(pairs[0::2], pairs[1::2]):
    s = open(path).read()
    if 'this.motion.after(' in s:
        print('skip (already wrapped)', path)
        continue
    i = s.find(fn + '(')
    if i < 0:
        print('MISSING call', fn, 'in', path)
        continue
    line_start = s.rfind('\n', 0, i) + 1
    indent = re.match(r'\s*', s[line_start:]).group(0)
    depth, j = 0, i
    while True:
        c = s[j]
        if c == '(':
            depth += 1
        elif c == ')':
            depth -= 1
            if depth == 0:
                break
        j += 1
    end = s.index(';', j) + 1
    m = re.match(re.escape(fn) + r'\(\s*([\w.]+)', s[i:])
    root = m.group(1)
    s = (
        s[:line_start]
        + f'{indent}const snap = this.motion.before({root});\n'
        + s[line_start:end]
        + f'\n{indent}this.motion.after({root}, snap);'
        + s[end:]
    )
    open(path, 'w').write(s)
    print('wrapped', path, '→', fn, '(', root, ')')
