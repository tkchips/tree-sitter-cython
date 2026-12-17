; Cython inserts the opening string of an extern-from-* block into the C file.
((cdef_extern_block
   source: "*"
   (block
     . (comment)*
     . (string (string_content) @injection.content)))
 (#set! injection.language "c")
 (#set! injection.include-children))
