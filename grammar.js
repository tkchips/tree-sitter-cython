/**
 * @file Cython grammar for tree-sitter (based on Python grammar)
 * @author Max Brunsfeld <maxbrunsfeld@gmail.com>
 * @license MIT
 * @see {@link https://docs.python.org/3/reference/grammar.html|Python 3 grammar}
 * @see {@link https://cython.readthedocs.io/|Cython documentation}
 */


/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
  // this resolves a conflict between the usage of ':' in a lambda vs in a
  // typed parameter. In the case of a lambda, we don't allow typed parameters.
  lambda: -2,
  typed_parameter: -1,
  conditional: -1,

  parenthesized_expression: 1,
  parenthesized_list_splat: 1,
  or: 10,
  and: 11,
  not: 12,
  compare: 13,
  bitwise_or: 14,
  bitwise_and: 15,
  xor: 16,
  shift: 17,
  plus: 18,
  times: 19,
  unary: 20,
  power: 21,
  call: 22,
  cdef: 1,
  c_type: 2,
};

const SEMICOLON = ';';

module.exports = grammar({
  name: 'cython',

  extras: $ => [
    $.comment,
    /[\s\f\uFEFF\u2060\u200B]|\r?\n/,
    $.line_continuation,
  ],

  conflicts: $ => [
    [$.primary_expression, $.pattern],
    [$.dotted_name, $.primary_expression, $.c_type, $._implicit_return_name],
    [$.dotted_name, $.c_type, $._implicit_return_name],
    [$.primary_expression, $.list_splat_pattern],
    [$.tuple, $.tuple_pattern],
    [$.list, $.list_pattern],
    [$.with_item, $._collection_elements],
    [$.named_expression, $.as_pattern],
    [$.print_statement, $.primary_expression],
    [$.type_alias_statement, $.primary_expression],
    [$.match_statement, $.primary_expression],
    // T f[N] can introduce either an array or a template function.
    [$.primary_expression, $.template_parameter],
  ],

  supertypes: $ => [
    $._simple_statement,
    $._compound_statement,
    $.expression_statement,
    $.expression,
    $.primary_expression,
    $.pattern,
    $.parameter,
  ],

  externals: $ => [
    $._newline,
    $._indent,
    $._dedent,
    $.string_start,
    $._string_content,
    $.escape_interpolation,
    $.string_end,

    // Mark comments as external tokens so that the external scanner is always
    // invoked, even if no external token is expected. This allows for better
    // error recovery, because the external scanner can maintain the overall
    // structure by returning dedent tokens whenever a dedent occurs, even
    // if no dedent is expected.
    $.comment,

    // Allow the external scanner to check for the validity of closing brackets
    // so that it can avoid returning dedent tokens between brackets.
    ']',
    ')',
    '}',
    'except',
  ],

  inline: $ => [
    $._simple_statement,
    $._compound_statement,
    $._suite,
    $._expressions,
    $._left_hand_side,
    $.keyword_identifier,
  ],

  reserved: {
    global: _ => [
      // https://docs.python.org/3/reference/lexical_analysis.html#keywords
      'False', 'await', 'else', 'import', 'pass',
      'None', 'break', 'except', 'in', 'raise',
      'True', 'class', 'finally', 'is', 'return',
      'and', 'continue', 'for', 'lambda', 'try',
      'as', 'def', 'from', 'nonlocal', 'while',
      'assert', 'del', 'global', 'not', 'with',
      'async', 'elif', 'if', 'or', 'yield',
    ],
  },

  word: $ => $.identifier,

  rules: {
    module: $ => repeat($._statement),

    _statement: $ => choice(
      $._simple_statements,
      $._compound_statement,
    ),

    // Simple statements

    _simple_statements: $ => seq(
      sep1($._simple_statement, SEMICOLON),
      optional(SEMICOLON),
      $._newline,
    ),

    _simple_statement: $ => choice(
      $.future_import_statement,
      $.import_statement,
      $.import_from_statement,
      $.print_statement,
      $.assert_statement,
      $.expression_statement,
      $.return_statement,
      $.delete_statement,
      $.raise_statement,
      $.pass_statement,
      $.break_statement,
      $.continue_statement,
      $.global_statement,
      $.nonlocal_statement,
      $.exec_statement,
      $.type_alias_statement,
      // Cython simple statements
      $.cimport_statement,
      $.cimport_from_statement,
      $.cdef_attribute_declaration,
      $.cdef_object_statement,
      $.cdef_function_declaration,
      $.cdef_statement,
      $.ctypedef_statement,
      $.cython_def_statement,
      $.cython_include_statement,
    ),

    import_statement: $ => seq(
      'import',
      $._import_list,
    ),

    import_prefix: _ => repeat1('.'),

    relative_import: $ => seq(
      $.import_prefix,
      optional($.dotted_name),
    ),

    future_import_statement: $ => seq(
      'from',
      '__future__',
      'import',
      choice(
        $._import_list,
        seq('(', $._import_list, ')'),
      ),
    ),

    import_from_statement: $ => seq(
      'from',
      field('module_name', choice(
        $.relative_import,
        $.dotted_name,
      )),
      'import',
      choice(
        $.wildcard_import,
        $._import_list,
        seq('(', $._import_list, ')'),
      ),
    ),

    _import_list: $ => seq(
      commaSep1(field('name', choice(
        $.dotted_name,
        $.aliased_import,
      ))),
      optional(','),
    ),

    aliased_import: $ => seq(
      field('name', $.dotted_name),
      'as',
      field('alias', $.identifier),
    ),

    wildcard_import: _ => '*',

    print_statement: $ => choice(
      prec(1, seq(
        'print',
        $.chevron,
        repeat(seq(',', field('argument', $.expression))),
        optional(',')),
      ),
      prec(-3, prec.dynamic(-1, seq(
        'print',
        commaSep1(field('argument', $.expression)),
        optional(','),
      ))),
    ),

    chevron: $ => seq(
      '>>',
      $.expression,
    ),

    assert_statement: $ => seq(
      'assert',
      commaSep1($.expression),
    ),

    expression_statement: $ => choice(
      $.expression,
      $.tuple_expression,
      $.assignment,
      $.augmented_assignment,
      $.yield,
    ),

    tuple_expression: $ =>
      seq($.expression, ',', optional(seq(commaSep1($.expression), optional(',')))),

    named_expression: $ => seq(
      field('name', $._named_expression_lhs),
      ':=',
      field('value', $.expression),
    ),

    _named_expression_lhs: $ => choice(
      $.identifier,
      $.keyword_identifier,
    ),

    return_statement: $ => seq(
      'return',
      optional($._expressions),
    ),

    delete_statement: $ => seq(
      'del',
      $._expressions,
    ),

    _expressions: $ => choice(
      $.expression,
      $.expression_list,
    ),

    raise_statement: $ => seq(
      'raise',
      optional($._expressions),
      optional(seq('from', field('cause', $.expression))),
    ),

    pass_statement: _ => prec.left('pass'),
    break_statement: _ => prec.left('break'),
    continue_statement: _ => prec.left('continue'),

    // Compound statements

    _compound_statement: $ => choice(
      $.if_statement,
      $.for_statement,
      $.for_from_statement,
      $.while_statement,
      $.try_statement,
      $.with_statement,
      $.function_definition,
      $.class_definition,
      $.decorated_definition,
      $.match_statement,
      // Cython compound statements
      $.cdef_block,
      $.cdef_function_definition,
      $.cdef_class_definition,
      $.cpp_class_definition,
      $.ctypedef_struct_declaration,
      $.ctypedef_struct_definition,
      $.ctypedef_enum_definition,
      $.ctypedef_fused_definition,
      $.ctypedef_class_definition,
      $.cdef_struct_definition,
      $.cdef_union_definition,
      $.c_struct_definition,
      $.cdef_enum_definition,
      $.cdef_extern_block,
      $.cython_if_statement,
      $.cython_property_definition,
    ),

    if_statement: $ => seq(
      'if',
      field('condition', $.expression),
      ':',
      field('consequence', $._suite),
      repeat(field('alternative', $.elif_clause)),
      optional(field('alternative', $.else_clause)),
    ),

    elif_clause: $ => seq(
      'elif',
      field('condition', $.expression),
      ':',
      field('consequence', $._suite),
    ),

    else_clause: $ => seq(
      'else',
      ':',
      field('body', $._suite),
    ),

    match_statement: $ => seq(
      'match',
      commaSep1(field('subject', $.expression)),
      optional(','),
      ':',
      field('body', alias($._match_block, $.block)),
    ),

    _match_block: $ => choice(
      seq(
        $._indent,
        repeat(field('alternative', $.case_clause)),
        $._dedent,
      ),
      $._newline,
    ),

    case_clause: $ => seq(
      'case',
      commaSep1($.case_pattern),
      optional(','),
      optional(field('guard', $.if_clause)),
      ':',
      field('consequence', $._suite),
    ),

    for_statement: $ => seq(
      optional('async'),
      'for',
      field('left', $._left_hand_side),
      'in',
      field('right', $._expressions),
      ':',
      field('body', $._suite),
      field('alternative', optional($.else_clause)),
    ),

    // Keep comparisons outside the bounds so the loop variable stays visible.
    for_from_statement: $ => seq(
      'for', field('target', $.identifier), 'from',
      field('start', $.primary_expression),
      choice(...['<', '>'].map(op => seq(
        field('start_operator', choice(op, `${op}=`)),
        field('bound', $.identifier),
        field('end_operator', choice(op, `${op}=`)),
      ))),
      field('end', $.primary_expression),
      optional(seq('by', field('step', $.primary_expression))),
      ':', field('body', $._suite),
      optional(field('alternative', $.else_clause)),
    ),

    while_statement: $ => seq(
      'while',
      field('condition', $.expression),
      ':',
      field('body', $._suite),
      optional(field('alternative', $.else_clause)),
    ),

    try_statement: $ => seq(
      'try',
      ':',
      field('body', $._suite),
      repeat($.except_clause),
      optional($.else_clause),
      optional($.finally_clause),
    ),

    except_clause: $ => seq(
      'except',
      optional(token(prec(1, '*'))),
      optional(choice(
        seq(
          field('value', $.expression),
          optional(seq('as', field('alias', $.expression))),
        ),
        commaSep1(field('value', $.expression)),
      )),
      ':',
      $._suite,
    ),

    finally_clause: $ => seq(
      'finally',
      ':',
      $._suite,
    ),

    with_statement: $ => seq(
      optional('async'),
      'with',
      $.with_clause,
      ':',
      field('body', $._suite),
    ),

    with_clause: $ => choice(
      seq(commaSep1($.with_item), optional(',')),
      seq('(', commaSep1($.with_item), optional(','), ')'),
    ),

    with_item: $ => prec.dynamic(1, seq(
      field('value', $.expression),
    )),

    function_definition: $ => seq(
      optional('async'),
      'def',
      field('name', $.identifier),
      field('type_parameters', optional($.type_parameter)),
      field('parameters', $.parameters),
      optional(
        seq(
          '->',
          field('return_type', $.type),
        ),
      ),
      ':',
      field('body', $._suite),
    ),

    parameters: $ => seq(
      '(',
      optional($._parameters),
      ')',
    ),

    lambda_parameters: $ => $._parameters,

    list_splat: $ => seq(
      '*',
      $.expression,
    ),

    dictionary_splat: $ => seq(
      '**',
      $.expression,
    ),

    global_statement: $ => seq(
      'global',
      commaSep1($.identifier),
    ),

    nonlocal_statement: $ => seq(
      'nonlocal',
      commaSep1($.identifier),
    ),

    exec_statement: $ => seq(
      'exec',
      field('code', choice($.string, $.identifier)),
      optional(
        seq(
          'in',
          commaSep1($.expression),
        ),
      ),
    ),

    type_alias_statement: $ => prec.dynamic(1, seq(
      'type',
      field('left', $.type),
      '=',
      field('right', $.type),
    )),

    class_definition: $ => seq(
      'class',
      field('name', $.identifier),
      field('type_parameters', optional($.type_parameter)),
      field('superclasses', optional($.argument_list)),
      ':',
      field('body', $._suite),
    ),
    type_parameter: $ => seq(
      '[',
      commaSep1($.type),
      optional(','),
      ']',
    ),

    parenthesized_list_splat: $ => prec(PREC.parenthesized_list_splat, seq(
      '(',
      choice(
        alias($.parenthesized_list_splat, $.parenthesized_expression),
        $.list_splat,
      ),
      ')',
    )),

    argument_list: $ => seq(
      '(',
      optional(seq(commaSep1(
        choice(
          $.expression,
          $.list_splat,
          $.dictionary_splat,
          alias($.parenthesized_list_splat, $.parenthesized_expression),
          $.keyword_argument,
        ),
      ), optional(','))),
      ')',
    ),

    decorated_definition: $ => seq(
      repeat1($.decorator),
      field('definition', choice(
        $.class_definition,
        $.function_definition,
        $.cdef_function_definition,
        seq($.cdef_function_declaration, $._newline),
        $.cdef_class_definition,
      )),
    ),

    decorator: $ => seq(
      '@',
      $.expression,
      $._newline,
    ),

    _suite: $ => choice(
      alias($._simple_statements, $.block),
      seq($._indent, $.block),
      alias($._newline, $.block),
    ),

    block: $ => seq(
      repeat($._statement),
      $._dedent,
    ),

    expression_list: $ => prec.right(seq(
      $.expression,
      choice(
        ',',
        seq(
          repeat1(seq(
            ',',
            $.expression,
          )),
          optional(','),
        ),
      ),
    )),

    dotted_name: $ => prec(1, sep1($.identifier, '.')),

    // Match cases

    case_pattern: $ => prec(1, choice(
      alias($._as_pattern, $.as_pattern),
      $.keyword_pattern,
      $._simple_pattern,
    )),

    _simple_pattern: $ => prec(1, choice(
      $.class_pattern,
      $.splat_pattern,
      $.union_pattern,
      alias($._list_pattern, $.list_pattern),
      alias($._tuple_pattern, $.tuple_pattern),
      $.dict_pattern,
      $.string,
      $.concatenated_string,
      $.true,
      $.false,
      $.none,
      seq(optional('-'), choice($.integer, $.float)),
      $.complex_pattern,
      $.dotted_name,
      '_',
    )),

    _as_pattern: $ => seq($.case_pattern, 'as', $.identifier),

    union_pattern: $ => prec.right(seq($._simple_pattern, repeat1(prec.left(seq('|', $._simple_pattern))))),

    _list_pattern: $ => seq(
      '[',
      optional(seq(
        commaSep1($.case_pattern),
        optional(','),
      )),
      ']',
    ),

    _tuple_pattern: $ => seq(
      '(',
      optional(seq(
        commaSep1($.case_pattern),
        optional(','),
      )),
      ')',
    ),

    dict_pattern: $ => seq(
      '{',
      optional(seq(
        commaSep1(choice($._key_value_pattern, $.splat_pattern)),
        optional(','),
      )),
      '}',
    ),

    _key_value_pattern: $ => seq(
      field('key', $._simple_pattern),
      ':',
      field('value', $.case_pattern),
    ),

    keyword_pattern: $ => seq($.identifier, '=', $._simple_pattern),

    splat_pattern: $ => prec(1, seq(choice('*', '**'), choice($.identifier, '_'))),

    class_pattern: $ => seq(
      $.dotted_name,
      '(',
      optional(seq(
        commaSep1($.case_pattern),
        optional(','),
      )),
      ')',
    ),

    complex_pattern: $ => prec(1, seq(
      optional('-'),
      choice($.integer, $.float),
      choice('+', '-'),
      choice($.integer, $.float),
    )),

    // Patterns

    _parameters: $ => seq(
      commaSep1($.parameter),
      optional(','),
    ),

    _patterns: $ => seq(
      commaSep1($.pattern),
      optional(','),
    ),

    parameter: $ => choice(
      alias($._def_c_parameter, $.c_parameter),
      $._python_parameter,
    ),

    _python_parameter: $ => choice(
      $.identifier,
      $.typed_parameter,
      $.default_parameter,
      $.typed_default_parameter,
      $.list_splat_pattern,
      $.tuple_pattern,
      $.keyword_separator,
      $.positional_separator,
      $.dictionary_splat_pattern,
    ),

    _def_c_type: $ => buildCType($, {
      allowGroupedTypes: false,
    }),

    _def_c_parameter: $ => seq(
      field('type', alias($._def_c_type, $.c_type)),
      field('name', $.identifier),
      repeat(field('suffix', $.c_array_declarator)),
      optional(seq('not', field('not_none', $.none))),
      optional(seq('=', field('default', $.expression))),
    ),

    pattern: $ => choice(
      $.identifier,
      $.keyword_identifier,
      $.subscript,
      $.attribute,
      $.list_splat_pattern,
      $.tuple_pattern,
      $.list_pattern,
    ),

    tuple_pattern: $ => seq(
      '(',
      optional($._patterns),
      ')',
    ),

    list_pattern: $ => seq(
      '[',
      optional($._patterns),
      ']',
    ),

    default_parameter: $ => seq(
      field('name', choice($.identifier, $.tuple_pattern)),
      '=',
      field('value', $.expression),
    ),

    typed_default_parameter: $ => prec(PREC.typed_parameter, seq(
      field('name', $.identifier),
      ':',
      field('type', $.type),
      '=',
      field('value', $.expression),
    )),

    list_splat_pattern: $ => seq(
      '*',
      choice($.identifier, $.keyword_identifier, $.subscript, $.attribute),
    ),

    dictionary_splat_pattern: $ => seq(
      '**',
      choice($.identifier, $.keyword_identifier, $.subscript, $.attribute),
    ),

    // Extended patterns (patterns allowed in match statement are far more flexible than simple patterns though still a subset of "expression")

    as_pattern: $ => prec.left(seq(
      $.expression,
      'as',
      field('alias', alias($.expression, $.as_pattern_target)),
    )),

    // Expressions

    _expression_within_for_in_clause: $ => choice(
      $.expression,
      alias($.lambda_within_for_in_clause, $.lambda),
    ),

    expression: $ => choice(
      $.comparison_operator,
      $.not_operator,
      $.boolean_operator,
      $.lambda,
      $.primary_expression,
      $.conditional_expression,
      $.named_expression,
      $.as_pattern,
    ),

    primary_expression: $ => choice(
      $.await,
      $.binary_operator,
      $.identifier,
      $.keyword_identifier,
      $.string,
      $.concatenated_string,
      $.integer,
      $.float,
      $.true,
      $.false,
      $.none,
      $.c_cast_expression,
      $.address_of_expression,
      $.new_expression,
      $.unary_operator,
      $.attribute,
      $.subscript,
      $.call,
      $.list,
      $.list_comprehension,
      $.dictionary,
      $.dictionary_comprehension,
      $.set,
      $.set_comprehension,
      $.tuple,
      $.parenthesized_expression,
      $.generator_expression,
      $.ellipsis,
      alias($.list_splat_pattern, $.list_splat),
    ),

    not_operator: $ => prec(PREC.not, seq(
      'not',
      field('argument', $.expression),
    )),

    boolean_operator: $ => choice(
      prec.left(PREC.and, seq(
        field('left', $.expression),
        field('operator', 'and'),
        field('right', $.expression),
      )),
      prec.left(PREC.or, seq(
        field('left', $.expression),
        field('operator', 'or'),
        field('right', $.expression),
      )),
    ),

    binary_operator: $ => {
      const table = [
        [prec.left, '+', PREC.plus],
        [prec.left, '-', PREC.plus],
        [prec.left, '*', PREC.times],
        [prec.left, '@', PREC.times],
        [prec.left, '/', PREC.times],
        [prec.left, '%', PREC.times],
        [prec.left, '//', PREC.times],
        [prec.right, '**', PREC.power],
        [prec.left, '|', PREC.bitwise_or],
        [prec.left, '&', PREC.bitwise_and],
        [prec.left, '^', PREC.xor],
        [prec.left, '<<', PREC.shift],
        [prec.left, '>>', PREC.shift],
      ];

      // @ts-ignore
      return choice(...table.map(([fn, operator, precedence]) => fn(precedence, seq(
        field('left', $.primary_expression),
        // @ts-ignore
        field('operator', operator),
        field('right', $.primary_expression),
      ))));
    },

    unary_operator: $ => prec(PREC.unary, seq(
      field('operator', choice('+', '-', '~')),
      field('argument', $.primary_expression),
    )),

    new_expression: $ => prec(PREC.call, seq(
      'new', field('type', choice($.identifier, $.dotted_name, $.template_type)),
      field('arguments', $.argument_list),
    )),

    address_of_expression: $ => prec(PREC.unary, seq(
      '&', field('argument', $.primary_expression),
    )),

    c_cast_expression: $ => prec(PREC.unary, seq(
      '<',
      field('type', choice($.c_function_pointer_type, $.c_type)),
      optional(field('optional', alias('?', $.identifier))),
      '>',
      field('value', $.primary_expression),
    )),

    _not_in: _ => seq('not', 'in'),

    _is_not: _ => seq('is', 'not'),

    comparison_operator: $ => prec.left(PREC.compare, seq(
      $.primary_expression,
      repeat1(seq(
        field('operators',
          choice(
            '<',
            '<=',
            '==',
            '!=',
            '>=',
            '>',
            '<>',
            'in',
            alias($._not_in, 'not in'),
            'is',
            alias($._is_not, 'is not'),
          )),
        $.primary_expression,
      )),
    )),

    lambda: $ => prec(PREC.lambda, seq(
      'lambda',
      field('parameters', optional($.lambda_parameters)),
      ':',
      field('body', $.expression),
    )),

    lambda_within_for_in_clause: $ => seq(
      'lambda',
      field('parameters', optional($.lambda_parameters)),
      ':',
      field('body', $._expression_within_for_in_clause),
    ),

    assignment: $ => seq(
      field('left', $._left_hand_side),
      choice(
        seq('=', field('right', $._right_hand_side)),
        seq(':', field('type', $.type)),
        seq(':', field('type', $.type), '=', field('right', $._right_hand_side)),
      ),
    ),

    augmented_assignment: $ => seq(
      field('left', $._left_hand_side),
      field('operator', choice(
        '+=', '-=', '*=', '/=', '@=', '//=', '%=', '**=',
        '>>=', '<<=', '&=', '^=', '|=',
      )),
      field('right', $._right_hand_side),
    ),

    _left_hand_side: $ => choice(
      $.pattern,
      $.pattern_list,
    ),

    pattern_list: $ => seq(
      $.pattern,
      choice(
        ',',
        seq(
          repeat1(seq(
            ',',
            $.pattern,
          )),
          optional(','),
        ),
      ),
    ),

    _right_hand_side: $ => choice(
      $.expression,
      $.expression_list,
      $.assignment,
      $.augmented_assignment,
      $.pattern_list,
      $.yield,
    ),

    yield: $ => prec.right(seq(
      'yield',
      choice(
        seq(
          'from',
          $.expression,
        ),
        optional($._expressions),
      ),
    )),

    attribute: $ => prec(PREC.call, seq(
      field('object', $.primary_expression),
      '.',
      field('attribute', choice($.identifier, alias('as', $.identifier))),
    )),

    subscript: $ => prec(PREC.call, seq(
      field('value', $.primary_expression),
      '[',
      commaSep1(field('subscript', choice($.expression, $.slice))),
      optional(','),
      ']',
    )),

    slice: $ => seq(
      optional($.expression),
      ':',
      optional($.expression),
      optional(seq(':', optional($.expression))),
    ),

    ellipsis: _ => '...',

    call: $ => prec(PREC.call, seq(
      field('function', $.primary_expression),
      field('arguments', choice(
        $.generator_expression,
        $.argument_list,
      )),
    )),

    typed_parameter: $ => prec(PREC.typed_parameter, seq(
      choice(
        $.identifier,
        $.list_splat_pattern,
        $.dictionary_splat_pattern,
      ),
      ':',
      field('type', $.type),
    )),

    type: $ => choice(
      prec(1, $.expression),
      $.splat_type,
      $.generic_type,
      $.union_type,
      $.constrained_type,
      $.member_type,
    ),
    splat_type: $ => prec(1, seq(choice('*', '**'), $.identifier)),
    generic_type: $ => prec(1, seq(
      choice(
        $.identifier,
        alias('type', $.identifier),
      ),
      $.type_parameter,
    )),
    union_type: $ => prec.left(seq($.type, '|', $.type)),
    constrained_type: $ => prec.right(seq($.type, ':', $.type)),
    member_type: $ => seq($.type, '.', $.identifier),

    keyword_argument: $ => seq(
      field('name', choice($.identifier, $.keyword_identifier)),
      '=',
      field('value', $.expression),
    ),

    // Literals

    list: $ => seq(
      '[',
      optional($._collection_elements),
      ']',
    ),

    set: $ => seq(
      '{',
      $._collection_elements,
      '}',
    ),

    tuple: $ => seq(
      '(',
      optional($._collection_elements),
      ')',
    ),

    dictionary: $ => seq(
      '{',
      optional(commaSep1(choice($.pair, $.dictionary_splat))),
      optional(','),
      '}',
    ),

    pair: $ => seq(
      field('key', $.expression),
      ':',
      field('value', $.expression),
    ),

    list_comprehension: $ => seq(
      '[',
      field('body', $.expression),
      $._comprehension_clauses,
      ']',
    ),

    dictionary_comprehension: $ => seq(
      '{',
      field('body', $.pair),
      $._comprehension_clauses,
      '}',
    ),

    set_comprehension: $ => seq(
      '{',
      field('body', $.expression),
      $._comprehension_clauses,
      '}',
    ),

    generator_expression: $ => seq(
      '(',
      field('body', $.expression),
      $._comprehension_clauses,
      ')',
    ),

    _comprehension_clauses: $ => seq(
      $.for_in_clause,
      repeat(choice(
        $.for_in_clause,
        $.if_clause,
      )),
    ),

    parenthesized_expression: $ => prec(PREC.parenthesized_expression, seq(
      '(',
      choice($.expression, $.yield),
      ')',
    )),

    _collection_elements: $ => seq(
      commaSep1(choice(
        $.expression, $.yield, $.list_splat, $.parenthesized_list_splat,
      )),
      optional(','),
    ),

    for_in_clause: $ => prec.left(seq(
      optional('async'),
      'for',
      field('left', $._left_hand_side),
      'in',
      field('right', commaSep1($._expression_within_for_in_clause)),
      optional(','),
    )),

    if_clause: $ => seq(
      'if',
      $.expression,
    ),

    conditional_expression: $ => prec.right(PREC.conditional, seq(
      $.expression,
      'if',
      $.expression,
      'else',
      $.expression,
    )),

    concatenated_string: $ => seq(
      $.string,
      repeat1($.string),
    ),

    string: $ => seq(
      $.string_start,
      repeat(choice($.interpolation, $.string_content)),
      $.string_end,
    ),

    string_content: $ => prec.right(repeat1(
      choice(
        $.escape_interpolation,
        $.escape_sequence,
        $._not_escape_sequence,
        $._string_content,
      ))),

    interpolation: $ => seq(
      '{',
      field('expression', $._f_expression),
      optional('='),
      optional(field('type_conversion', $.type_conversion)),
      optional(field('format_specifier', $.format_specifier)),
      '}',
    ),

    _f_expression: $ => choice(
      $.expression,
      $.expression_list,
      $.pattern_list,
      $.yield,
    ),

    escape_sequence: _ => token.immediate(prec(1, seq(
      '\\',
      choice(
        /u[a-fA-F\d]{4}/,
        /U[a-fA-F\d]{8}/,
        /x[a-fA-F\d]{2}/,
        /\d{1,3}/,
        /\r?\n/,
        /['"abfrntv\\]/,
        /N\{[^}]+\}/,
      ),
    ))),

    _not_escape_sequence: _ => token.immediate('\\'),

    format_specifier: $ => seq(
      ':',
      repeat(choice(
        token(prec(1, /[^{}\n]+/)),
        alias($.interpolation, $.format_expression),
      )),
    ),

    type_conversion: _ => /![a-z]/,

    integer: _ => token(choice(
      seq(
        choice('0x', '0X'),
        repeat1(/_?[A-Fa-f0-9]+/),
        optional(/[Ll]/),
      ),
      seq(
        choice('0o', '0O'),
        repeat1(/_?[0-7]+/),
        optional(/[Ll]/),
      ),
      seq(
        choice('0b', '0B'),
        repeat1(/_?[0-1]+/),
        optional(/[Ll]/),
      ),
      seq(
        repeat1(/[0-9]+_?/),
        choice(
          optional(/[Ll]/), // long numbers
          optional(/[jJ]/), // complex numbers
        ),
      ),
    )),

    float: _ => {
      const digits = repeat1(/[0-9]+_?/);
      const exponent = seq(/[eE][\+-]?/, digits);

      return token(seq(
        choice(
          seq(digits, '.', optional(digits), optional(exponent)),
          seq(optional(digits), '.', digits, optional(exponent)),
          seq(digits, exponent),
        ),
        optional(/[jJ]/),
      ));
    },

    identifier: _ => /[_\p{XID_Start}][_\p{XID_Continue}]*/,

    keyword_identifier: $ => choice(
      prec(-3, alias(
        choice(
          'print',
          'exec',
          'async',
          'await',
          // Cython keywords
          'new',
          'cdef',
          'cpdef',
          'cimport',
          'ctypedef',
          'nogil',
          'gil',
          'readonly',
          'public',
          'inline',
          'api',
          'extern',
          'noexcept',
          'packed',
          'struct',
          'union',
          'enum',
          'fused',
          'property',
          'include',
          'DEF',
          'IF',
          'ELIF',
          'ELSE',
        ),
        $.identifier,
      )),
      alias(
        choice('type', 'match'),
        $.identifier,
      ),
    ),

    true: _ => 'True',
    false: _ => 'False',
    none: _ => 'None',

    await: $ => prec(PREC.unary, seq(
      'await',
      $.primary_expression,
    )),

    comment: _ => token(seq('#', /.*/)),

    line_continuation: _ => token(seq('\\', choice(seq(optional('\r'), '\n'), '\0'))),

    positional_separator: _ => '/',
    keyword_separator: _ => '*',

    // =========================================================================
    // Cython rules
    // =========================================================================

    // --- Phase 1: cimport ---

    cimport_statement: $ => seq(
      'cimport',
      $._import_list,
    ),

    cimport_from_statement: $ => seq(
      'from',
      field('module_name', choice(
        $.relative_import,
        $.dotted_name,
      )),
      'cimport',
      choice(
        $.wildcard_import,
        $._import_list,
        seq('(', $._import_list, ')'),
      ),
    ),

    // --- Phase 2: C type system and cdef variable declarations ---

    c_type: $ => buildCType($),

    template_type: $ => prec(PREC.c_type, seq(
      field('name', choice($.identifier, $.dotted_name)),
      field('arguments', $.type_argument_list),
    )),

    type_argument_list: $ => seq(
      '[', commaSep1(choice($.c_type, $.c_function_pointer_type)),
      repeat(seq(',', $.buffer_option)), optional(','), ']',
    ),

    buffer_option: $ => seq(
      field('name', $.identifier), '=', field('value', $.expression),
    ),

    c_tuple_type: $ => seq(
      '(',
      $.c_type,
      ',',
      commaSep1($.c_type),
      optional(','),
      ')',
    ),

    parenthesized_c_type: $ => seq(
      '(',
      $.c_type,
      ')',
    ),

    // In extern suites the expression lexer can also emit the power token.
    c_pointer_declarator: $ => prec(PREC.c_type, repeat1(seq(
      choice('*', '**'), optional(alias('const', $.type_qualifier)),
    ))),

    c_reference_declarator: _ => prec(PREC.c_type, choice('&', '&&')),

    c_memoryview_declarator: $ => seq(
      '[',
      commaSep1($.memoryview_slice),
      ']',
    ),

    memoryview_slice: $ => seq(
      ':',
      optional(seq(':', field('step', $.expression))),
    ),

    c_declarator: $ => choice(
      seq(
        field('function_pointer', $.c_function_pointer_declarator),
        optional(seq('=', field('value', $.expression))),
      ),
      $._c_simple_declarator,
    ),

    _c_simple_declarator: $ => seq(
      optional(field('prefix', $.c_pointer_declarator)),
      field('name', choice($.identifier, alias('as', $.identifier))),
      optional(field('cname', $.string)),
      optional(field('suffix', repeat1($.c_array_declarator))),
      optional(seq('=', field('value', $.expression))),
    ),

    c_function_pointer_declarator: $ => seq(
      '(',
      '*',
      field('name', $.identifier),
      ')',
      field('parameters', $.c_declaration_parameters),
      optional($._c_function_modifiers),
    ),

    c_array_declarator: $ => seq(
      '[',
      optional(field('size', $.expression)),
      ']',
    ),

    // A numeric dimension can also precede the name (int[4] buf).
    _c_type_array: $ => seq('[', optional(field('size', $.integer)), ']'),

    cdef_object_statement: $ => seq(
      field('storage', 'cdef'), field('name', $.identifier),
      optional(seq('=', field('value', $.expression))),
    ),

    cdef_statement: $ => prec(PREC.cdef, seq(
      field('storage', 'cdef'),
      optional(field('visibility', choice('readonly', 'public'))),
      field('type', $.c_type),
      commaSep1(field('declarator', $.c_declarator)),
    )),

    cdef_attribute_declaration: $ => prec(PREC.cdef + 1, seq(
      field('storage', 'cdef'),
      field('visibility', choice('public', 'readonly')),
      field('name', $.identifier),
    )),

    // bare typed declarations inside extern/struct blocks: `int x`
    c_variable_declaration: $ => prec(PREC.c_type, seq(
      optional(field('visibility', choice('public', 'readonly'))),
      field('type', $.c_type),
      commaSep1(field('declarator', $.c_declarator)),
    )),

    c_variable_declaration_without_function_pointer: $ => prec(PREC.c_type, seq(
      field('type', $.c_type),
      commaSep1(field('declarator', $._c_simple_declarator)),
    )),

    cdef_block: $ => prec(PREC.cdef + 1, seq(
      field('storage', 'cdef'),
      optional(field('visibility', choice('public', 'readonly'))),
      ':',
      field('body', $._cython_extern_suite),
    )),

    cdef_struct_definition: $ => prec(PREC.cdef + 1, seq(
      'cdef',
      optional(field('modifier', alias('packed', $.identifier))),
      field('kind', alias('struct', $.identifier)),
      field('name', $.identifier),
      optional(field('cname', $.string)),
      ':',
      field('body', $._cython_extern_suite),
    )),

    cdef_union_definition: $ => prec(PREC.cdef + 1, seq(
      field('storage', 'cdef'),
      $._c_union,
    )),

    _c_union: $ => seq(
      field('kind', alias('union', $.identifier)),
      field('name', $.identifier),
      ':',
      field('body', $._cython_extern_suite),
    ),

    c_struct_definition: $ => prec(PREC.cdef + 1, seq(
      field('kind', alias('struct', $.identifier)),
      field('name', $.identifier),
      ':',
      field('body', $._cython_extern_suite),
    )),

    cdef_enum_definition: $ => prec(PREC.cdef + 1, seq(
      field('storage', choice('cdef', 'cpdef')),
      $._c_enum,
    )),

    _c_enum: $ => seq(
      'enum',
      choice(
        seq(
          field('scoped', 'class'), field('name', $.identifier),
          optional(seq('(', field('underlying_type', $.c_type), ')')),
        ),
        optional(field('name', $.identifier)),
      ),
      ':',
      field('body', $._c_enum_suite),
    ),

    c_enum_member: $ => seq(
      field('name', $.identifier),
      optional(seq('=', field('value', $.expression))),
    ),

    _c_enum_members: $ => seq(
      commaSep1($.c_enum_member),
      optional(','),
    ),

    _c_enum_suite: $ => choice(
      alias($._inline_enum_block, $.block),
      seq($._indent, alias($._c_enum_block, $.block)),
      alias($._newline, $.block),
    ),

    _inline_enum_block: $ => seq($._c_enum_members, $._newline),

    _c_enum_block: $ => seq(
      repeat(seq($._c_enum_members, $._newline)),
      $._dedent,
    ),

    // --- Phase 3: cdef/cpdef function definitions ---

    _cdef_function_signature: $ => prec(PREC.cdef + 2, seq(
      field('storage', choice('cdef', 'cpdef')),
      optional(field('inline', 'inline')),
      optional(field('api', 'api')),
      optional(field('return_type', $.c_type)),
      field('name', $.identifier),
      optional(field('cname', $.string)),
      choice(
        field('parameters', $.c_parameters),
        seq(
          field('type_parameters', $.c_template_parameters),
          field('parameters', $.c_declaration_parameters),
        ),
      ),
      optional($._c_function_modifiers),
    )),

    cdef_function_definition: $ => prec(PREC.cdef + 1, seq(
      $._cdef_function_signature,
      ':',
      field('body', $._suite),
    )),

    cdef_function_declaration: $ => $._cdef_function_signature,

    c_parameters: $ => seq(
      '(',
      optional($._c_parameters_list),
      ')',
    ),

    c_declaration_parameters: $ => seq(
      '(',
      optional($._c_declaration_parameters_list),
      ')',
    ),

    _c_parameters_list: $ => seq(
      commaSep1(choice($.c_parameter, $.c_variadic_parameter)),
      optional(','),
    ),

    _c_declaration_parameters_list: $ => seq(
      commaSep1(choice($.c_declaration_parameter, $.c_variadic_parameter)),
      optional(','),
    ),

    _c_function_pointer_parameters_list: $ => seq(
      commaSep1(choice(
        alias($.c_declaration_parameter, $.c_parameter),
        $.c_variadic_parameter,
      )),
      optional(','),
    ),

    c_function_pointer_parameters: $ => seq(
      '(',
      optional($._c_function_pointer_parameters_list),
      ')',
    ),

    _named_c_parameter: $ => seq(
      field('type', $.c_type),
      field('name', $.identifier),
      repeat(field('suffix', $.c_array_declarator)),
      optional(seq('=', field('default', choice($.expression, '*')))),
    ),

    // Only unambiguous C types may omit the name here: a bare identifier
    // such as self is a Python-style parameter, not an unnamed type.
    _unnamed_c_type: $ => choice(
      alias(choice('int', 'char', 'short', 'long', 'double', 'float', 'bint', 'void'), $.primitive_type),
      prec(PREC.c_type, seq(
        choice($.template_type, $.identifier),
        field('suffix', choice($.c_reference_declarator, $.c_pointer_declarator)),
      )),
    ),

    c_parameter: $ => choice(
      $._named_c_parameter,
      field('type', alias($._unnamed_c_type, $.c_type)),
      seq(field('name', $.identifier), '=', field('default', '*')),
      seq(
        field('type', $.c_function_pointer_type),
        optional(seq('=', field('default', $.expression))),
      ),
      $._python_parameter,
    ),

    c_declaration_parameter: $ => choice(
      seq(
        field('type', $.c_function_pointer_type),
        optional(seq('=', field('default', $.expression))),
      ),
      $._named_c_parameter,
      seq(
        field('type', $.c_type),
        optional(seq('=', field('default', $.expression))),
      ),
      $._python_parameter,
    ),

    c_variadic_parameter: _ => '...',

    cdef_except_clause: $ => prec.left(seq(
      'except',
      choice(
        '+',
        '?',
        seq(optional('?'), $.expression),
        '*',
      ),
    )),

    c_noexcept_clause: $ => alias('noexcept', $.identifier),

    _c_function_modifiers: $ => choice(
      seq(
        field('noexcept', $.c_noexcept_clause),
        optional(field('nogil', alias('nogil', $.identifier))),
        optional(field('except_clause', $.cdef_except_clause)),
      ),
      seq(
        'with',
        field('gil', alias('gil', $.identifier)),
        optional(field('except_clause', $.cdef_except_clause)),
      ),
      seq(
        field('nogil', alias('nogil', $.identifier)),
        optional(field('except_clause', $.cdef_except_clause)),
      ),
      seq(
        field('except_clause', $.cdef_except_clause),
        optional(choice(
          field('nogil', alias('nogil', $.identifier)),
          seq('with', field('gil', alias('gil', $.identifier))),
        )),
      ),
    ),

    // bare function declarations inside extern blocks: `T sin[T](T x)`
    c_function_declaration: $ => $._c_function_signature,

    _c_function_signature: $ => prec(PREC.cdef, seq(
      optional(field('extern', 'extern')),
      optional(field('inline', 'inline')),
      field('return_type', $.c_type),
      field('name', $.identifier),
      optional(field('cname', $.string)),
      optional(field('type_parameters', $.c_template_parameters)),
      field('parameters', $.c_declaration_parameters),
      optional($._c_function_modifiers),
    )),

    // Custom suite for cdef extern blocks and ctypedef struct/union/enum bodies
    // where bare C declarations (c_function_declaration, c_variable_declaration) are valid
    _cython_extern_suite: $ => choice(
      seq($._indent, alias($._cython_extern_block, $.block)),
      alias($._newline, $.block),
    ),

    _cython_extern_block: $ => seq(
      repeat(choice(
        $._statement,
        alias($._cpp_class, $.cpp_class_definition),
        alias($._c_enum, $.cdef_enum_definition),
        alias($._c_union, $.cdef_union_definition),
        $._cython_declaration_statements,
      )),
      $._dedent,
    ),

    // An external prototype may omit its return type. Keep this alternative
    // out of cppclass bodies, where the same syntax declares a constructor.
    _implicit_return_name: $ => prec(PREC.c_type, $.identifier),

    _implicit_return_prototype: $ => prec(PREC.c_type, seq(
      field('name', $._implicit_return_name),
      field('parameters', $.c_declaration_parameters),
      optional($._c_function_modifiers),
    )),

    _cython_declaration_statements: $ => seq(
      sep1(choice(
        $.c_function_declaration,
        alias($._implicit_return_prototype, $.c_function_declaration),
        $.c_variable_declaration,
      ), SEMICOLON),
      optional(SEMICOLON),
      $._newline,
    ),

    // --- Phase 4: cdef class definitions ---

    cdef_class_definition: $ => seq(
      field('storage', 'cdef'),
      'class',
      field('name', $.identifier),
      field('superclasses', optional($.argument_list)),
      ':',
      field('body', $._suite),
    ),

    cpp_class_definition: $ => prec(PREC.cdef + 1, seq(
      field('storage', 'cdef'),
      $._cpp_class,
    )),

    _cpp_class: $ => seq(
      'cppclass',
      field('name', $.identifier),
      optional(field('cname', $.string)),
      optional(field('type_parameters', $.c_template_parameters)),
      optional(field('superclasses', $.argument_list)),
      choice($._newline, seq(':', field('body', $._cpp_class_suite))),
    ),

    _cpp_class_suite: $ => choice(
      seq($._indent, alias($._cpp_class_block, $.block)),
      alias($._newline, $.block),
    ),

    _cpp_class_block: $ => seq(
      repeat(choice(
        $._statement,
        alias($._cpp_class, $.cpp_class_definition),
        alias($._decorated_cpp_method, $.decorated_definition),
        $._cpp_class_cython_declaration_statements,
        $._cpp_class_declaration_statements,
      )),
      $._dedent,
    ),

    _decorated_cpp_method: $ => seq(
      repeat1($.decorator),
      field('definition', $.c_function_declaration),
      $._newline,
    ),

    _cpp_method: $ => seq(
      $._c_function_signature,
      optional(field('qualifier', alias('const', $.type_qualifier))),
    ),

    _cpp_class_cython_declaration_statements: $ => seq(
      sep1(choice(alias($._cpp_method, $.c_function_declaration), $.c_variable_declaration_without_function_pointer), SEMICOLON),
      optional(SEMICOLON),
      $._newline,
    ),

    _cpp_class_declaration_statements: $ => seq(
      sep1(choice(
        $.cpp_constructor_declaration,
        $.cpp_operator_declaration,
      ), SEMICOLON),
      optional(SEMICOLON),
      $._newline,
    ),

    cpp_constructor_declaration: $ => prec(PREC.c_type + 1, seq(
      field('name', $.identifier),
      field('parameters', $.c_declaration_parameters),
      optional($._c_function_modifiers),
    )),

    cpp_operator_declaration: $ => prec(PREC.c_type + 1, seq(
      optional(field('return_type', $.c_type)),
      field('operator', $.cpp_operator),
      optional(field('type_parameters', $.c_template_parameters)),
      field('parameters', $.c_declaration_parameters),
      optional($._c_function_modifiers),
      optional(field('qualifier', alias('const', $.type_qualifier))),
    )),

    cpp_operator: $ => seq(
      'operator',
      choice(
        '+', '-', '*', '/', '%', '^', // Arithmetic
        '&', '|', '~', '!', // Bitwise
        '=', // Assignmnet
        '<', '>', '==', '!=', '<=', '>=', // Comparison
        '<<', '>>', // Shift
        '++', '--', // Increment
        ',', seq('(', ')'), seq('[', ']'), // Access
        $.c_type,
      ),
    ),

    c_template_parameters: $ => seq(
      '[',
      commaSep1($.template_parameter),
      optional(','),
      ']',
    ),

    template_parameter: $ => seq(
      field('name', choice($.identifier, $.template_type)),
      optional(seq('=', field('default', '*'))),
    ),

    // --- Phase 5: ctypedef ---

    ctypedef_statement: $ => prec(PREC.cdef, seq(
      'ctypedef',
      choice(
        field('type', $.c_function_type),
        field('type', $.c_function_pointer_type),
        seq(
          field('type', $.c_type),
          field('name', $.identifier),
          optional(field('cname', $.string)),
        ),
      ),
    )),

    c_function_type: $ => seq(
      field('return_type', $.c_type),
      field('name', $.identifier),
      optional(field('cname', $.string)),
      field('parameters', $.c_declaration_parameters),
      optional($._c_function_modifiers),
    ),

    c_function_pointer_type: $ => prec(PREC.cdef + 1, seq(
      field('return_type', $.c_type),
      '(',
      '*',
      optional(seq(field('name', $.identifier), optional(field('cname', $.string)))),
      ')',
      field('parameters', alias($.c_function_pointer_parameters, $.c_parameters)),
      optional($._c_function_modifiers),
    )),

    ctypedef_struct_declaration: $ => prec(PREC.cdef, seq(
      'ctypedef',
      $._ctypedef_struct_head,
      optional(field('cname', $.string)),
    )),

    ctypedef_struct_definition: $ => prec(PREC.cdef + 1, seq(
      'ctypedef',
      $._ctypedef_struct_head,
      optional(field('cname', $.string)),
      ':',
      field('body', $._cython_extern_suite),
    )),

    ctypedef_enum_definition: $ => prec(PREC.cdef + 2, seq(
      'ctypedef',
      field('kind', alias('enum', $.identifier)),
      field('name', $.identifier),
      ':',
      field('body', $._c_enum_suite),
    )),

    _ctypedef_struct_head: $ => seq(
      field('kind', choice(
        alias('struct', $.identifier),
        alias('union', $.identifier),
        alias('enum', $.identifier),
      )),
      field('name', $.identifier),
    ),

    ctypedef_class_definition: $ => seq(
      'ctypedef', optional(field('extern', 'extern')), 'class', field('name', $.dotted_name),
      optional(field('superclasses', $.argument_list)),
      optional(field('options', $.ctypedef_class_options)),
      choice($._newline, seq(':', field('body', $._cython_extern_suite))),
    ),

    ctypedef_class_options: $ => seq(
      '[', commaSep1(choice(
        seq('object', field('cname', $.identifier)),
        seq('type', field('type', $.identifier)),
        seq('check_size', field('check_size', choice('ignore', 'warn', 'error'))),
      )), optional(','), ']',
    ),

    ctypedef_fused_definition: $ => seq(
      'ctypedef',
      'fused',
      field('name', $.identifier),
      ':',
      $._indent,
      field('body', alias($._fused_type_block, $.block)),
    ),

    _fused_type_block: $ => seq(
      repeat1(seq($.c_type, $._newline)),
      $._dedent,
    ),

    // --- Phase 6: cdef extern blocks ---
    // e.g. cdef extern from "<vector>" namespace "std" nogil:
    cdef_extern_block: $ => prec(PREC.cdef + 1, seq(
      field('storage', 'cdef'),
      'extern',
      optional(seq(
        'from',
        field('source', choice($.string, '*')),
      )),
      optional(seq(
        'namespace',
        field('namespace', $.string),
      )),
      optional(field('nogil', 'nogil')),
      ':',
      field('body', $._cython_extern_suite),
    )),

    // --- Phase 7: compile-time directives, include, property ---

    cython_def_statement: $ => seq(
      'DEF',
      field('name', $.identifier),
      '=',
      field('value', $.expression),
    ),

    cython_if_statement: $ => prec.right(seq(
      'IF',
      field('condition', $.expression),
      ':',
      field('consequence', $._suite),
      repeat(field('alternative', $.cython_elif_clause)),
      optional(field('alternative', $.cython_else_clause)),
    )),

    cython_elif_clause: $ => seq(
      'ELIF',
      field('condition', $.expression),
      ':',
      field('consequence', $._suite),
    ),

    cython_else_clause: $ => seq(
      'ELSE',
      ':',
      field('body', $._suite),
    ),

    cython_include_statement: $ => seq(
      'include',
      field('path', $.string),
    ),

    cython_property_definition: $ => seq(
      'property',
      field('name', $.identifier),
      ':',
      field('body', $._suite),
    ),
  },
});

module.exports.PREC = PREC;

/**
 * Creates a rule to match one or more of the rules separated by a comma
 *
 * @param {RuleOrLiteral} rule
 *
 * @returns {SeqRule}
 */
function commaSep1(rule) {
  return sep1(rule, ',');
}

/**
 * Creates a rule to match one or more occurrences of `rule` separated by `sep`
 *
 * @param {RuleOrLiteral} rule
 *
 * @param {RuleOrLiteral} separator
 *
 * @returns {SeqRule}
 */
function sep1(rule, separator) {
  return seq(rule, repeat(seq(separator, rule)));
}

/**
 * Creates a C type rule, with minor context-dependent switches.
 *
 * @param {GrammarSymbols<string>} $
 * @param {{
 *   allowGroupedTypes?: boolean,
 * }} [options]
 *
 * @returns {Rule}
 */
function buildCType($, options = {}) {
  const {
    allowGroupedTypes = true,
  } = options;

  const keyword = value => alias(value, $.primitive_type);
  const complex_keyword = alias(token(prec(1, 'complex')), $.primitive_type);
  const integer_type = choice(
    keyword('char'),
    keyword('short'),
    seq(keyword('short'), keyword('int')),
    keyword('int'),
    keyword('long'),
    seq(keyword('long'), keyword('int')),
    seq(keyword('long'), keyword('long')),
    seq(keyword('long'), keyword('long'), keyword('int')),
  );
  const numeric_type = choice(
    integer_type,
    seq(keyword('float'), complex_keyword),
    seq(keyword('double'), complex_keyword),
    seq(keyword('long'), keyword('double'), complex_keyword),
    keyword('float'),
    keyword('double'),
    seq(keyword('long'), keyword('double')),
  );

  return prec.right(PREC.c_type, seq(
    optional(alias('const', $.type_qualifier)),
    choice(
      seq(choice(alias('unsigned', $.type_qualifier), alias('signed', $.type_qualifier)), optional(integer_type)),
      numeric_type,
      keyword('void'),
      keyword('bint'),
      ...(allowGroupedTypes ? [$.c_tuple_type, $.parenthesized_c_type] : []),
      $.template_type,
      $.dotted_name,
      $.identifier,
    ),
    optional(field('suffix', choice(
      seq($.c_pointer_declarator, repeat(alias($._c_type_array, $.c_array_declarator))),
      $.c_reference_declarator,
      $.c_memoryview_declarator,
      repeat1(alias($._c_type_array, $.c_array_declarator)),
    ))),
  ));
}
