const assert = require('node:assert/strict');
const { test } = require('node:test');
const Parser = require('tree-sitter');

function parse(source) {
  const parser = new Parser();
  parser.setLanguage(require('.'));
  const root = parser.parse(source).rootNode;
  assert.equal(root.hasError, false, root.toString());
  return root;
}

test('declaration fields expose anonymous modifier tokens', () => {
  const root = parse(`cpdef inline api int run(int x)
cdef public int count
cdef readonly:
    int size
cdef extern from "header.h" nogil:
    int raise_ "raise" (int signum)
`);
  const [fn, variable, block, external] = root.namedChildren;
  assert.equal(fn.childForFieldName('storage').text, 'cpdef');
  assert.equal(fn.childForFieldName('inline').text, 'inline');
  assert.equal(fn.childForFieldName('api').text, 'api');
  assert.equal(variable.childForFieldName('storage').text, 'cdef');
  assert.equal(variable.childForFieldName('visibility').text, 'public');
  assert.equal(block.childForFieldName('visibility').text, 'readonly');
  assert.equal(external.childForFieldName('nogil').text, 'nogil');
  assert.equal(external.childForFieldName('source').text, '"header.h"');
  const method = external.childForFieldName('body').firstNamedChild;
  assert.equal(method.childForFieldName('cname').text, '"raise"');
});

test('def and cdef expose one complete type per typed parameter', () => {
  const root = parse(`def f(unsigned long long n):
    pass
cdef void g(unsigned long long n):
    pass
`);
  for (const fn of root.namedChildren) {
    const param = fn.childForFieldName('parameters').firstNamedChild;
    assert.equal(param.type, 'c_parameter');
    const types = param.childrenForFieldName('type');
    assert.equal(types.length, 1);
    assert.equal(types[0].type, 'c_type');
    assert.equal(types[0].text, 'unsigned long long');
  }
});

test('template defaults and memoryview steps retain their positions', () => {
  const root = parse(`cdef cppclass vector[T, ALLOCATOR=*]:
    pass
cdef int[:, ::1] a
cdef int[::1, :] b
`);
  const parameters = root.descendantsOfType('template_parameter');
  assert.deepEqual(parameters.map(p => p.childForFieldName('name').text), ['T', 'ALLOCATOR']);
  assert.equal(parameters[1].childForFieldName('default').text, '*');
  const slices = root.descendantsOfType('memoryview_slice');
  assert.deepEqual(slices.map(s => s.childForFieldName('step')?.text),
    [undefined, '1', '1', undefined]);
});
