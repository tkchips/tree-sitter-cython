# tree-sitter-cython



Cython grammar for [tree-sitter][].

Based on the original [tree-sitter-python](https://github.com/tree-sitter/tree-sitter-python) repository.

[tree-sitter]: https://github.com/tree-sitter/tree-sitter

## Real-world regression tests

Run `tree-sitter generate` and `tree-sitter test` first. To reproduce the Linux
CI check with Cython 3.2.4 installed, run

```sh
python3 scripts/parse_real_corpus.py "$(python3 -c 'import Cython, pathlib; print(pathlib.Path(Cython.__file__).parent / "Includes")')" \
  --expected-failures scripts/expected_failures.txt
```

The script checks `.pyx`, `.pxd` and `.pxi` files recursively. For other source
trees, omit the allowlist or provide a separate list of known failures relative
to the input directory. Each unexpected failing file makes the check fail,
even if the total number of failures stays constant.

## References

- [Python 2 Grammar](https://docs.python.org/2/reference/grammar.html)
- [Python 3 Grammar](https://docs.python.org/3/reference/grammar.html)
