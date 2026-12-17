cimport numpy as np
#                ^ definition.module
from libc.math cimport sin, cos as cosine
#                      ^ definition.module
#                                  ^ definition.module

cdef extern from "example.h":
    int count
    #   ^ definition.variable
    cdef cppclass Box:
        #         ^ definition.class
        Box(int)
        # <- definition.function
        int operator+(int)
        #   ^ definition.function
        cppclass const_iterator:
            #    ^ definition.class
            pass

ctypedef struct Opaque
#               ^ definition.type
ctypedef void freefunc(void *)
#             ^ definition.type
ctypedef enum Kind:
#             ^ definition.type
    FIRST
cdef enum Direction:
#         ^ definition.type
    LEFT, RIGHT

cdef class Record:
    #      ^ definition.class
    cdef readonly int width, height
    #                 ^ definition.variable
    #                        ^ definition.variable
    cdef cache
    #    ^ definition.variable
    cpdef int size(self)
    #         ^ definition.function
