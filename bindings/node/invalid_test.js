const assert = require('node:assert/strict');
const { test } = require('node:test');
const Parser = require('tree-sitter');

const parser = new Parser();
parser.setLanguage(require('.'));

for (const [label, invalid, valid] of [
  ['constructor arguments', 'p = new Box(,)', 'p = new Box(value,)'],
  ['enum underlying type', 'cdef enum class E():\n    item', 'cdef enum class E(int):\n    item'],
  ['utility template', 'ctypedef struct {{name}}:\n    pass', 'ctypedef struct Slice:\n    pass'],
]) {
  test(`reject malformed ${label} and accept its corrected form`, () => {
    assert.equal(parser.parse(invalid + '\n').rootNode.hasError, true);
    assert.equal(parser.parse(valid + '\n').rootNode.hasError, false);
  });
}

test('distinguish implicit prototypes from callbacks returning a user type', () => {
  const root = parser.parse(`cdef extern from *:
    Context (*create)(int)
    authenticated(const Context *ctx)
    Context *lookup(int index)
`).rootNode;
  assert.equal(root.hasError, false, root.toString());
  const [callback, implicit, typed] = root.firstNamedChild.childForFieldName('body').namedChildren;
  assert.equal(callback.descendantsOfType('c_function_pointer_declarator').length, 1);
  assert.equal(implicit.type, 'c_function_declaration');
  assert.equal(implicit.childForFieldName('name').text, 'authenticated');
  assert.equal(implicit.childForFieldName('return_type'), null);
  assert.equal(typed.childForFieldName('return_type').text, 'Context *');
});
