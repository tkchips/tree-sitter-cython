(module
  (expression_statement
    (assignment left: (identifier) @name) @definition.constant))

(class_definition
  name: (identifier) @name) @definition.class

(cdef_class_definition
  name: (identifier) @name) @definition.class

(cpp_class_definition
  name: (identifier) @name) @definition.class

(ctypedef_class_definition
  name: (dotted_name) @name) @definition.class

(function_definition
  name: (identifier) @name) @definition.function

(cdef_function_definition
  name: (identifier) @name) @definition.function

(cdef_function_declaration
  name: (identifier) @name) @definition.function

(c_function_declaration
  name: (identifier) @name) @definition.function

(cpp_constructor_declaration
  name: (identifier) @name) @definition.function

(cpp_operator_declaration
  operator: (cpp_operator) @name) @definition.function

(ctypedef_statement
  name: (identifier) @name) @definition.type

(ctypedef_statement
  type: (_ name: (identifier) @name)) @definition.type

(cdef_struct_definition name: (identifier) @name) @definition.type
(cdef_union_definition name: (identifier) @name) @definition.type
(c_struct_definition name: (identifier) @name) @definition.type
(c_enum_member name: (identifier) @name) @definition.constant

(ctypedef_struct_declaration
  name: (identifier) @name) @definition.type

(ctypedef_struct_definition
  name: (identifier) @name) @definition.type

(ctypedef_enum_definition
  name: (identifier) @name) @definition.type

(cdef_enum_definition
  name: (identifier) @name) @definition.type

(ctypedef_fused_definition
  name: (identifier) @name) @definition.type

(cdef_statement
  declarator: (c_declarator name: (identifier) @name)) @definition.variable

(cdef_attribute_declaration
  name: (identifier) @name) @definition.variable

(cdef_object_statement
  name: (identifier) @name) @definition.variable

(c_variable_declaration
  declarator: (c_declarator name: (identifier) @name)) @definition.variable

(c_variable_declaration_without_function_pointer
  [(c_type) ","] . (c_pointer_declarator)? . (identifier) @name) @definition.variable

(c_function_pointer_declarator name: (identifier) @name) @definition.variable

(cimport_statement
  name: (dotted_name) @name) @definition.module

(cimport_statement
  name: (aliased_import alias: (identifier) @name)) @definition.module

(cimport_from_statement
  name: (dotted_name) @name) @definition.module

(cimport_from_statement
  name: (aliased_import alias: (identifier) @name)) @definition.module

(cython_def_statement
  name: (identifier) @name) @definition.constant

(cython_property_definition
  name: (identifier) @name) @definition.property

(call
  function: [
    (identifier) @name
    (attribute attribute: (identifier) @name)
  ]) @reference.call
