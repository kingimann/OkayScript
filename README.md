# OkayScript

OkayScript is a general-purpose programming language with its own compiler, written from scratch. It used to live
inside [OkaySpaceGameEngine](https://github.com/kingimann/OkaySpaceGameEngine) and now has its own repository.

One command, `okayscript`, does two jobs:

- **Native compiler.** `okayscript build`, `run` and `check` type-check a program and compile it straight to a real
  executable for Linux x86-64, Linux ARM64, Windows x86-64 or WebAssembly, with no C library and no other compiler
  involved.
- **Script runner.** `okayscript script file.okay` (or just `okayscript file.okay`) runs a file on the OkayScript
  bytecode virtual machine, the dynamic mode a host program (such as a game engine) embeds.

```okayscript
print("Hello, world!")
```

## Build

You need Linux, `bash` and a C++17 compiler (`g++`).

The native compiler (`okayscript build/run/check/test/fmt/lsp/...`):

```bash
JOBS=4 bash okayscript/native/build.sh
```

It is written to `okayscript/native/build/okayscript`. Try it:

```bash
okayscript/native/build/okayscript run examples/okayscript_native/hello.okay
```

The embeddable language library (`okayscript::lang`), the script-VM command-line runner and their tests, with CMake:

```bash
cmake -S . -B build-cmake -G Ninja
```

```bash
cmake --build build-cmake
```

```bash
ctest --test-dir build-cmake
```

The full native test suite (`TARGETS=linux-x64` runs one target instead of all three):

```bash
TARGETS=linux-x64 bash okayscript/native/build.sh --test
```

## Using OkayScript from another CMake project

Add this repository (for example as a git submodule) and:

```cmake
set(OKAYSCRIPT_BUILD_TESTS OFF)
add_subdirectory(path/to/OkayScript)
target_link_libraries(my_program PRIVATE okayscript::lang)
```

## Repository layout

| Folder | What it holds |
|---|---|
| `okayscript/src`, `okayscript/include` | The language core: lexer, parser, syntax tree, bytecode VM (`okayscript::lang`) |
| `okayscript/cli` | The script-VM command-line runner |
| `okayscript/native` | The native compiler: checker, lowering, project system, LSP, formatter, debugger support, and its tests |
| `okayscript/okay` | The standard library (`okay.*`), written in OkayScript |
| `okayscript/templates` | Project templates for `okayscript new` |
| `okayscript/tests` | Tests of the language core |
| `tools/okaycodegen` | OkayCodegen: the code generator (IR, optimizer, x86-64 / ARM64 / wasm32 back ends, object writers, linkers) |
| `tools/okayms` | The Windows-side pieces the compiler uses (import libraries, PDB, linker compatibility) |
| `tests/okayscript_cli` | Script-VM command-line cases (stdout, stderr, exit code) |
| `tests/okayscript_compare/bench` | C++ sides of the benchmarks |
| `examples/` | Example programs |
| `docs/wiki/okayscript` | The OkayScript wiki (published to this repository's GitHub Wiki) |
| `docs/scripting`, `docs/design` | Design notes for the language, VM, bytecode and standard library |
| `scripts/` | Wiki example checker, migration tools |

The folder layout is the same as it was inside OkaySpaceGameEngine, so paths in the docs and scripts still match.

## Documentation

Start with the wiki: [`docs/wiki/okayscript/Home.md`](docs/wiki/okayscript/Home.md) and
[Getting Started](docs/wiki/okayscript/Getting-Started.md). The detailed feature tracker is
[`okayscript/LANGUAGE_COMPLETENESS.md`](okayscript/LANGUAGE_COMPLETENESS.md).

## License

See [LICENSE](LICENSE) (the same terms as OkaySpaceGameEngine, where this code came from).
