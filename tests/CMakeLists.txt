# OkayScript's own tests: they link only okayscript_lang (moved here from OkaySpaceGameEngine's tests/CMakeLists.txt).
# Lexer, parser, interpreter, natives and errors run real code and check output.
foreach(_oks lexer parser interpreter native errors classes vm bytecode fuzz language migrate)
    add_executable(test_okayscript_lang_${_oks} ${PROJECT_SOURCE_DIR}/okayscript/tests/test_${_oks}.cpp)
    target_link_libraries(test_okayscript_lang_${_oks} PRIVATE okayscript::lang)
    add_test(NAME okayscript_lang_${_oks} COMMAND test_okayscript_lang_${_oks})
endforeach()
# vm: the bytecode machine gives the recorded output, errors and lines (vm_expected.txt; every CLI case script too).
target_compile_definitions(test_okayscript_lang_vm PRIVATE OKS_CLI_CASES="${CMAKE_CURRENT_SOURCE_DIR}/okayscript_cli"
                           OKS_VM_EXPECTED="${PROJECT_SOURCE_DIR}/okayscript/tests/vm_expected.txt")
# fuzz: damaged, cut and random .okbc files are refused or run safely, never crash (OKS_FUZZ_ROUNDS sets how many).
target_compile_definitions(test_okayscript_lang_fuzz PRIVATE OKS_CLI_CASES="${CMAKE_CURRENT_SOURCE_DIR}/okayscript_cli")

# The okayscript CLI: each tests/okayscript_cli/<case> runs the real program and checks stdout, stderr and the exit code.
file(GLOB _oks_cases RELATIVE ${CMAKE_CURRENT_SOURCE_DIR}/okayscript_cli
     ${CMAKE_CURRENT_SOURCE_DIR}/okayscript_cli/*.out ${CMAKE_CURRENT_SOURCE_DIR}/okayscript_cli/*.err
     ${CMAKE_CURRENT_SOURCE_DIR}/okayscript_cli/*.code)
set(_oks_names "")
foreach(_c IN LISTS _oks_cases)
    get_filename_component(_n ${_c} NAME_WE)
    list(APPEND _oks_names ${_n})
endforeach()
list(REMOVE_DUPLICATES _oks_names)
foreach(_n IN LISTS _oks_names)
    add_test(NAME okayscript_cli_${_n}
             COMMAND ${CMAKE_COMMAND} -DEXE=$<TARGET_FILE:okayscript_cli> -DDIR=${CMAKE_CURRENT_SOURCE_DIR}/okayscript_cli
                     -DCASE=${_n} -P ${PROJECT_SOURCE_DIR}/okayscript/tests/run_cli_case.cmake)
    # The same case from a bytecode file: compiled with --compile, then run as .okbc (same output, errors and code).
    if(EXISTS ${CMAKE_CURRENT_SOURCE_DIR}/okayscript_cli/${_n}.okay)
        add_test(NAME okayscript_cli_bc_${_n}
                 COMMAND ${CMAKE_COMMAND} -DEXE=$<TARGET_FILE:okayscript_cli> -DDIR=${CMAKE_CURRENT_SOURCE_DIR}/okayscript_cli
                         -DCASE=${_n} -DBYTECODE=ON -P ${PROJECT_SOURCE_DIR}/okayscript/tests/run_cli_case.cmake)
    endif()
endforeach()

# `okayscript migrate` against scripts/okayscript_migrate_types.py and the command's safety.
find_package(Python3 COMPONENTS Interpreter QUIET)
if(Python3_Interpreter_FOUND)
    add_test(NAME okayscript_migrate_matches_script
             COMMAND ${Python3_EXECUTABLE} -I ${CMAKE_CURRENT_SOURCE_DIR}/scripts/test_okayscript_migrate_cmd.py
                     $<TARGET_FILE:okayscript_cli>)
endif()

# examples/okayscript_bytecode: the same output from source and from its bytecode file.
foreach(_bc OFF ON)
    add_test(NAME okayscript_example_bytecode_demo_${_bc}
             COMMAND ${CMAKE_COMMAND} -DEXE=$<TARGET_FILE:okayscript_cli> -DDIR=${PROJECT_SOURCE_DIR}/examples/okayscript_bytecode
                     -DCASE=bytecode_demo -DBYTECODE=${_bc} -P ${PROJECT_SOURCE_DIR}/okayscript/tests/run_cli_case.cmake)
endforeach()

# The language and its CLI depend on no outside code: no engine include in okayscript/, nothing extra in the link closure.
add_test(NAME okayscript_no_engine
         COMMAND ${CMAKE_COMMAND} -DSRC=${PROJECT_SOURCE_DIR}/okayscript
                 -DCLOSURE=${CMAKE_BINARY_DIR}/okayscript_link_closure.txt
                 -P ${PROJECT_SOURCE_DIR}/okayscript/tests/check_no_engine.cmake)
