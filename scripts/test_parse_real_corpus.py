import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).with_name('parse_real_corpus.py').resolve()


class RealCorpusTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.allowlist = self.root / 'expected failures.txt'

    def check(self, *args):
        return subprocess.run(
            [sys.executable, SCRIPT, self.root, *args],
            cwd=self.root, capture_output=True, text=True,
        )

    def test_expected_failure_and_same_count_regression(self):
        subdir = self.root / 'sub dir'
        subdir.mkdir()
        broken = subdir / 'file.pxi'
        good = self.root / 'file.pxi'
        broken.write_text('x = 1\n)\n')
        good.write_text('x = 1\n')
        (self.root / 'ok.pyx').write_text('pass\n')
        (self.root / 'ok.pxd').write_text('cdef int x\n')
        (self.root / 'ignored.py').write_text(')\n')
        self.allowlist.write_text('# Known syntax errors\n\nsub dir/file.pxi\n')
        result = self.check('--expected-failures', self.allowlist)
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('sub dir/file.pxi:2:1: ERROR (expected)', result.stdout)
        self.assertIn('3/4 passed, 1 failed (1 expected, 0 unexpected)', result.stdout)

        broken.write_text('x = 1\n')
        good.write_text(')\n')
        result = self.check('--expected-failures', self.allowlist)
        self.assertEqual(result.returncode, 1, result.stderr + result.stdout)
        self.assertIn('now passes', result.stdout)
        self.assertIn('3/4 passed, 1 failed (0 expected, 1 unexpected)', result.stdout)

    def test_empty_corpus_and_unknown_path(self):
        self.assertEqual(self.check().returncode, 2)
        (self.root / 'ok.pyx').write_text('pass\n')
        self.allowlist.write_text('typo.pyx\n')
        result = self.check('--expected-failures', self.allowlist)
        self.assertEqual(result.returncode, 2)
        self.assertIn('typo.pyx', result.stderr)

    def test_cli_failure_is_not_expected_syntax(self):
        (self.root / 'file.pxd').write_text('pass\n')
        self.allowlist.write_text('file.pxd\n')
        result = self.check('--expected-failures', self.allowlist, '--cli', sys.executable)
        self.assertEqual(result.returncode, 2)
        self.assertIn('tree-sitter failed', result.stderr)


if __name__ == '__main__':
    unittest.main()
