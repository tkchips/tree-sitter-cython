const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const Parser = require("tree-sitter");
const cython = require(".");
const [grammar] = require("../../tree-sitter.json").grammars;

function query(name, source) {
  const parser = new Parser();
  parser.setLanguage(cython);
  const { rootNode } = parser.parse(source);
  assert.ok(!rootNode.hasError, rootNode.toString());
  const path = join(__dirname, "../..", grammar[name] ?? `queries/${name}.scm`);
  return new Parser.Query(cython, readFileSync(path, "utf8")).matches(rootNode);
}

test("associate Cython sources, declarations and includes only", () => {
  assert.deepEqual(grammar["file-types"], ["pyx", "pxd", "pxi"]);
});

test("capture local scopes, definitions and references", () => {
  const matches = query("locals", `
ctypedef int Index
cdef class Box:
    cdef Index size
    cpdef int add(self, int delta):
        cdef int result = self.size + delta
        return result
`);
  const nodes = name => matches.flatMap(m => m.captures)
    .filter(c => c.name === name).map(c => c.node);
  assert.deepEqual(nodes("local.scope").map(n => n.type), [
    "module", "cdef_class_definition", "block", "cdef_function_definition", "block",
  ]);
  assert.deepEqual(nodes("local.definition").map(n => n.text), [
    "Index", "Box", "size", "add", "self", "delta", "result",
  ]);
  const refs = nodes("local.reference");
  assert.ok(refs.some(n => n.text === "self.size"));
  assert.ok(refs.some(n => n.text === "result" && n.parent.type === "return_statement"));
});

test("fold comments, multiline imports and declaration blocks", () => {
  const matches = query("folds", `# first
# second
from libc.math cimport (
    sin, cos
)
cdef extern from "box.h":
    cdef cppclass Box:
        int size
`);
  const folds = matches.map(m => m.captures.filter(c => c.name === "fold").map(c => c.node.type));
  assert.ok(folds.some(f => f.join() === "comment,comment"));
  for (const type of ["cimport_from_statement", "cdef_extern_block", "cpp_class_definition", "block"]) {
    assert.ok(folds.some(f => f.includes(type)), type);
  }
});

test("inject only opening C string content under extern from *", () => {
  const matches = query("injections", `
cdef extern from *:
    # injected C source
    """int x = 1;"""
    int x
    "later string"
cdef extern from "file.h":
    "header documentation"
"module string"
`);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].setProperties["injection.language"], "c");
  const [capture] = matches[0].captures;
  assert.equal(capture.name, "injection.content");
  assert.equal(capture.node.text, "int x = 1;");
});
