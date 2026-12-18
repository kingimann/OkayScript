# The native OkayScript compiler as a host tool of the CMake build, and okay.math's own compiled code for the script VM.
# (Taken from OkaySpaceGameEngine's cmake/OkayScriptSystems.cmake when OkayScript moved to its own repository; the
# engine-systems part stayed with the engine.)
#
# okay.math in the script VM (design note 235 of docs/scripting/okayscript_systems_design.md): the native compiler,
# built by okayscript/native/build.sh --compiler-only, writes okayscript/src/MathKernels.okay as an object for the
# build's target, and okayscript_lang links it, so `okayscript script` gives the same bits for math.Sin as a compiled
# program. Where OkayScript cannot write objects (MSVC, macOS, the web, OKAYSCRIPT_NATIVE=OFF), okayscript_lang is built
# with OKAYSCRIPT_MATH_KERNELS_UNAVAILABLE: those functions use the C library (they can be 1 ulp from okay.math).

option(OKAYSCRIPT_NATIVE "Build the native OkayScript compiler as a host tool (needs bash and g++)" ON)

set(OKAYSCRIPT_TARGET "")
set(OKAYSCRIPT_WHY_NOT "")
if(OKAYSCRIPT_NATIVE)
    string(TOLOWER "${CMAKE_SYSTEM_PROCESSOR}" _oks_cpu)
    if(CMAKE_SYSTEM_NAME STREQUAL "Linux" AND NOT ANDROID AND _oks_cpu MATCHES "^(x86_64|amd64)$")
        set(OKAYSCRIPT_TARGET linux-x64)
    elseif(CMAKE_SYSTEM_NAME STREQUAL "Linux" AND NOT ANDROID AND _oks_cpu MATCHES "^(aarch64|arm64)$")
        set(OKAYSCRIPT_TARGET linux-arm64)
    elseif(WIN32 AND MINGW AND _oks_cpu MATCHES "^(x86_64|amd64)$")
        set(OKAYSCRIPT_TARGET windows-x64)
    else()
        set(OKAYSCRIPT_WHY_NOT "OkayScript does not write objects for ${CMAKE_SYSTEM_NAME}/${CMAKE_SYSTEM_PROCESSOR} with ${CMAKE_CXX_COMPILER_ID} yet")
    endif()
    if(OKAYSCRIPT_TARGET)
        find_program(OKAYSCRIPT_BASH bash)
        if(CMAKE_CROSSCOMPILING OR NOT CMAKE_CXX_COMPILER_ID STREQUAL "GNU")
            find_program(OKAYSCRIPT_HOST_CXX NAMES g++ c++)
        else()
            set(OKAYSCRIPT_HOST_CXX "${CMAKE_CXX_COMPILER}")
        endif()
        if(NOT CMAKE_HOST_UNIX OR NOT OKAYSCRIPT_BASH OR NOT OKAYSCRIPT_HOST_CXX)
            set(OKAYSCRIPT_WHY_NOT "building the OkayScript compiler needs bash and a host g++")
            set(OKAYSCRIPT_TARGET "")
        endif()
    endif()
else()
    set(OKAYSCRIPT_WHY_NOT "OKAYSCRIPT_NATIVE is OFF")
endif()

set(_oks_root "${PROJECT_SOURCE_DIR}")
if(OKAYSCRIPT_TARGET)
    set(OKAYSCRIPT_NATIVE_OUT "${CMAKE_BINARY_DIR}/okayscript-native")
    set(OKAYSCRIPT_COMPILER "${OKAYSCRIPT_NATIVE_OUT}/okayscript")
    # Everything the compiler is built from: build.sh rebuilds only what changed.
    file(GLOB_RECURSE _oks_compiler_inputs CONFIGURE_DEPENDS
        "${_oks_root}/okayscript/native/src/*"
        "${_oks_root}/okayscript/okay/*.okay"
        "${_oks_root}/okayscript/templates/*"
        "${_oks_root}/okayscript/src/*.cpp"
        "${_oks_root}/okayscript/include/*"
        "${_oks_root}/okayscript/cli/main.cpp"
        "${_oks_root}/tools/okaycodegen/*.cpp"
        "${_oks_root}/tools/okaycodegen/*.hpp"
        "${_oks_root}/tools/okaycodegen/build.sh"
        "${_oks_root}/tools/okayms/src/*.cpp"
        "${_oks_root}/tools/okayms/include/okayms/*.hpp")
    cmake_host_system_information(RESULT _oks_cores QUERY NUMBER_OF_PHYSICAL_CORES)
    if(NOT _oks_cores OR _oks_cores LESS 1)
        set(_oks_cores 2)
    endif()
    add_custom_command(
        OUTPUT "${OKAYSCRIPT_COMPILER}"
        COMMAND ${CMAKE_COMMAND} -E env "CXX=${OKAYSCRIPT_HOST_CXX}" "JOBS=${_oks_cores}"
                "OKAYSCRIPT_OUT=${OKAYSCRIPT_NATIVE_OUT}"
                "${OKAYSCRIPT_BASH}" "${_oks_root}/okayscript/native/build.sh" --compiler-only
        DEPENDS ${_oks_compiler_inputs} "${_oks_root}/okayscript/native/build.sh"
        COMMENT "Building the OkayScript native compiler (host tool)"
        VERBATIM)
    add_custom_target(okayscript_native_compiler DEPENDS "${OKAYSCRIPT_COMPILER}")
    set(OKAYSCRIPT_COMPILER_INPUTS ${_oks_compiler_inputs} "${_oks_root}/okayscript/native/build.sh")
endif()

function(okayscript_math_kernels lib)
    if(NOT OKAYSCRIPT_TARGET)
        target_compile_definitions(${lib} PRIVATE OKAYSCRIPT_MATH_KERNELS_UNAVAILABLE)
        message(STATUS "okay.math in scripts: the C library (${OKAYSCRIPT_WHY_NOT}); math.Sin and the like can differ "
                       "from a compiled program's by 1 ulp in this build")
    else()
        set(obj "${CMAKE_BINARY_DIR}/okayscript-objects/okayscript_math_kernels.o")
        add_custom_command(
            OUTPUT "${obj}"
            COMMAND ${CMAKE_COMMAND} -E make_directory "${CMAKE_BINARY_DIR}/okayscript-objects"
            COMMAND "${OKAYSCRIPT_COMPILER}" build --release --target ${OKAYSCRIPT_TARGET} --emit obj
                    "${_oks_root}/okayscript/src/MathKernels.okay" -o "${obj}"
            DEPENDS okayscript_native_compiler ${OKAYSCRIPT_COMPILER_INPUTS} "${_oks_root}/okayscript/src/MathKernels.okay"
            WORKING_DIRECTORY "${_oks_root}"
            COMMENT "OkayScript: okay.math for the script VM"
            VERBATIM)
        add_custom_target(okayscript_math_kernels DEPENDS "${obj}")
        add_dependencies(${lib} okayscript_math_kernels)
        target_link_libraries(${lib} INTERFACE "${obj}")
        message(STATUS "okay.math in scripts: okay.math's own compiled code (${OKAYSCRIPT_TARGET})")
    endif()
endfunction()
