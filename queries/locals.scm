[
  (module)
  (function_definition)
  (cdef_function_definition)
  (class_definition)
  (cdef_class_definition)
  (cpp_class_definition)
  (ctypedef_class_definition)
  (block)
] @local.scope

; Names bound by declarations
[
  (class_definition name: (identifier) @local.definition)
  (cdef_class_definition name: (identifier) @local.definition)
  (cpp_class_definition name: (identifier) @local.definition)
  (ctypedef_class_definition name: (dotted_name (identifier) @local.definition .))
  (function_definition name: (identifier) @local.definition)
  (cdef_function_definition name: (identifier) @local.definition)
  (cdef_function_declaration name: (identifier) @local.definition)
  (c_function_declaration name: (identifier) @local.definition)
  (cython_property_definition name: (identifier) @local.definition)
  (cython_def_statement name: (identifier) @local.definition)
  (cdef_attribute_declaration name: (identifier) @local.definition)
  (cdef_object_statement name: (identifier) @local.definition)
  (c_declarator name: (identifier) @local.definition)
  (c_function_pointer_declarator name: (identifier) @local.definition)
  (c_variable_declaration_without_function_pointer
    [(c_type) ","] . (c_pointer_declarator)? . (identifier) @local.definition)
  (c_enum_member name: (identifier) @local.definition)
  (template_parameter name: (identifier) @local.definition)
  (ctypedef_statement name: (identifier) @local.definition)
  (ctypedef_statement type: (c_function_type name: (identifier) @local.definition))
  (ctypedef_struct_definition name: (identifier) @local.definition)
  (ctypedef_struct_declaration name: (identifier) @local.definition)
  (ctypedef_fused_definition name: (identifier) @local.definition)
  (ctypedef_enum_definition name: (identifier) @local.definition)
  (cdef_enum_definition name: (identifier) @local.definition)
  (cdef_struct_definition name: (identifier) @local.definition)
  (cdef_union_definition name: (identifier) @local.definition)
  (c_struct_definition name: (identifier) @local.definition)
]

; Parameters, assignments, loop targets and imports
(parameters (identifier) @local.definition)
(typed_parameter (identifier) @local.definition)
(default_parameter name: (identifier) @local.definition)
(typed_default_parameter name: (identifier) @local.definition)
(c_parameter . (identifier) @local.definition)
(c_parameter name: (identifier) @local.definition)
(c_declaration_parameter name: (identifier) @local.definition)
(assignment left: (identifier) @local.definition)
(for_statement left: (identifier) @local.definition)
(for_from_statement target: (identifier) @local.definition)
(aliased_import alias: (identifier) @local.definition)
(cimport_statement name: (dotted_name . (identifier) @local.definition))
(cimport_from_statement name: (dotted_name (identifier) @local.definition .))

(identifier) @local.reference
(attribute) @local.reference
