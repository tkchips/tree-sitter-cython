cdef const unsigned long long count
# <- keyword
#    ^ keyword.modifier
#          ^ keyword.modifier
#                   ^ type.builtin
cdef double complex value
#           ^ type.builtin
cdef signed int number
#    ^ keyword.modifier
cdef unsigned int count
#    ^ keyword.modifier
cdef const int readonly
#    ^ keyword.modifier
cdef object thing
#    ^ type.builtin
cdef namespace.Type item
#              ^ type
cdef Widget[int] widget
#      ^ type

DEF LIMIT = 4
# <- keyword

ctypedef struct Data "CData"
#        ^ keyword
#                    ^ string.special
ctypedef union Entry
#        ^ keyword
cdef enum Color:
#    ^ keyword
    BLUE

cdef extern from "example.h":
    cdef cppclass Box:
    #    ^ keyword
        pass

cpdef inline api int get_size(int x) noexcept nogil:
# <- keyword
#     ^ keyword.modifier
#            ^ keyword.modifier
#                                    ^ keyword
#                                             ^ keyword
    with gil:
    #    ^ keyword
        return sizeof(x)
        #      ^ keyword
