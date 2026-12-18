# OkayScript: a standalone, general-purpose programming language.
# This CMake build makes the language library (okayscript::lang), the `okayscript` command-line runner (the script VM)
# and their tests. The native compiler (`okayscript build/run/check/...`) is built by okayscript/native/build.sh.
#   cmake -S . -B build && cmake --build build -j && ctest --test-dir build
cmake_minimum_required(VERSION 3.20)
project(OkayScript LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
    set(CMAKE_BUILD_TYPE Release)
endif()

include(${PROJECT_SOURCE_DIR}/cmake/OkayScriptNative.cmake)
add_subdirectory(okayscript)
okayscript_math_kernels(okayscript_lang)

option(OKAYSCRIPT_BUILD_TESTS "Build the OkayScript tests" ${PROJECT_IS_TOP_LEVEL})
if(OKAYSCRIPT_BUILD_TESTS)
    enable_testing()
    add_subdirectory(tests)
endif()
