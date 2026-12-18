#!/usr/bin/env python3
r"""Check an external Cython tree with the generated parser in this checkout.

Example: python3 scripts/parse_real_corpus.py /path/to/Cython/Includes \
             --expected-failures scripts/expected_failures.txt

The allowlist contains one exact, slash-separated path relative to the corpus
per line. Blank lines and comments starting with # are ignored. Diagnostics
use one-based lines and byte columns. Exit 1 indicates new parse failures,
exit 2 an input or CLI error. Remove fixed entries to guard against regressions.
"""

from __future__ import annotations

import argparse
from pathlib import Path
import re
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
EXTENSIONS = {'.pxd', '.pyx', '.pxi'}
DIAGNOSTIC = re.compile(r'\((ERROR|MISSING.*?) \[(\d+), (\d+)\] - \[\d+, \d+\]\)$')


def parse_file(cli: str, path: Path) -> str | None:
    result = subprocess.run(
        [cli, 'parse', '-q', str(path)], cwd=ROOT, capture_output=True,
        encoding='utf-8', errors='replace',
    )
    if result.returncode == 0 and not result.stdout.strip():
        return None
    # The CLI also exits 1 for loader and compiler errors. Never allowlist those.
    match = DIAGNOSTIC.search(result.stdout.strip())
    if result.returncode == 1 and match:
        kind, row, column = match.groups()
        return f'{int(row) + 1}:{int(column) + 1}: {kind}'
    detail = result.stderr.strip() or result.stdout.strip() or f'exit {result.returncode}'
    raise RuntimeError(f'tree-sitter failed on {path}: {detail}')


def check(args: argparse.Namespace) -> int:
    root = args.directory.resolve(strict=True)
    files = sorted(p for p in root.rglob('*') if p.suffix in EXTENSIONS and p.is_file())
    if not files:
        raise ValueError(f'no .pyx, .pxd or .pxi files found under {root}')

    expected = set()
    if args.expected_failures:
        for line in args.expected_failures.read_text(encoding='utf-8').splitlines():
            name = line.strip()
            if name and not name.startswith('#'):
                expected.add(name)
    unknown = expected.difference(p.relative_to(root).as_posix() for p in files)
    if unknown:
        raise ValueError('unknown expected failures: ' + ', '.join(sorted(unknown)))

    failed = set()
    for path in files:
        name = path.relative_to(root).as_posix()
        diagnostic = parse_file(args.cli, path)
        if diagnostic:
            failed.add(name)
            status = 'expected' if name in expected else 'unexpected'
            print(f'{name}:{diagnostic} ({status})')
        elif name in expected:
            print(f'{name}: now passes, remove from expected failures')

    new = failed - expected
    print(f'{len(files) - len(failed)}/{len(files)} passed, {len(failed)} failed '
          f'({len(failed & expected)} expected, {len(new)} unexpected)')
    return int(bool(new))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--expected-failures', type=Path, metavar='FILE')
    binary = 'tree-sitter.exe' if sys.platform == 'win32' else 'tree-sitter'
    local = ROOT / 'node_modules' / 'tree-sitter-cli' / binary
    parser.add_argument('--cli', default=str(local) if local.is_file() else binary,
                        help='tree-sitter executable (defaults to local npm installation or PATH)')
    args = parser.parse_args()
    try:
        return check(args)
    except (OSError, ValueError, RuntimeError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    sys.exit(main())
