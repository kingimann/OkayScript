#!/usr/bin/env bash
# The iPhone targets (ios-arm64, ios-sim-arm64), as far as this machine can go: an app compiled for each, its Mach-O object
# checked (check_macho.py), only Apple's functions left for the linker, and what the targets do not have refused. With LLVM's
# ld64.lld installed the object is linked too. The app of github.com/kingimann/okayappnew runs in Apple's simulator there.
#   run_ios.sh <okayscript>
set -uo pipefail
OKAY="$(realpath "$1")"
cd "$(dirname "$0")"
W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT
pass=0 fail=0
ok() { pass=$((pass + 1)); }
bad() { fail=$((fail + 1)); echo "FAIL ios: $1"; }
for mode in "" --release; do
  for t in ios-arm64:2 ios-sim-arm64:7; do
    target=${t%:*} name="${t%:*} $mode"
    if ! "$OKAY" build app.okay --target "$target" $mode -o "$W/app.o" 2> "$W/err"; then bad "$name: $(head -3 "$W/err")"; continue; fi
    if ! undefined="$(python3 -I check_macho.py "$W/app.o" "${t#*:}" _main 2> "$W/err")"; then
      bad "$name: $(tail -1 "$W/err")"; continue
    fi
    ok
    other="$(tr ' ' '\n' <<< "$undefined" | grep -vE '^_(okay_test_rect|_exit|__error|write|writev|mmap|munmap|getpid|clock_gettime|nanosleep|arc4random_buf|dlsym|sel_registerName|(objc|object|class)_[A-Za-z]+|UI[A-Za-z]+|NS[A-Za-z]+)$')"
    if [[ -z "$other" ]]; then ok; else bad "$name: unexpected undefined symbols: $other"; fi
    lld="$(command -v ld64.lld || command -v ld64.lld-18)"
    if [[ -n "$lld" && "$target" == ios-arm64 ]]; then
      { echo "--- !tapi-tbd"; echo "tbd-version: 4"; echo "targets: [ arm64-ios ]"; echo "install-name: /usr/lib/libSystem.B.dylib"
        echo "exports:"; echo "  - targets: [ arm64-ios ]"; echo "    symbols: [ ${undefined// /, }, dyld_stub_binder ]"; echo "..."; } > "$W/apple.tbd"
      if "$lld" -arch arm64 -platform_version ios 15.0 17.0 -o "$W/app" "$W/app.o" "$W/apple.tbd" 2> "$W/err"; then ok
      else bad "$name: link: $(head -3 "$W/err")"; fi
    fi
  done
done
refused() {  # refused <what> <text in the message> <source> [option...]
  local what=$1 text=$2; printf '%s\n' "$3" > "$W/no.okay"; shift 3
  if "$OKAY" build "$W/no.okay" --target ios-arm64 -o "$W/no.o" "$@" > /dev/null 2> "$W/err"; then bad "$what is not refused"
  elif grep -qF -- "$text" "$W/err"; then ok; else bad "$what: $(head -2 "$W/err")"; fi
}
refused "C's ..." OS2040 $'extern "C" { function printf(ptr<unsigned char> f, ...) -> int }\nexport "C" function main() -> int { return 0 }'
refused "--shared-runtime" shared-runtime 'print(1)' --shared-runtime
refused "--freestanding" freestanding 'print(1)' --freestanding
refused "a thread" thread $'import okay.thread as thread\nthread.Thread t = thread.Start(own () => { print(1) })\nt.Join()'
refused "a narrow argument on the stack" OS2040 $'extern "C" { function f(int a, int b, int c, int d, int e, int f, int g, int h, int i) }\nexport "C" function main() -> int { return 0 }'
printf '%s\n' 'extern "C" {' '    function getpid() -> int' '}' 'export "C" function main() -> int {' '    print("hi")' '    unsafe {' '        return getpid()' '    }' '}' > "$W/shared.okay"
if "$OKAY" build "$W/shared.okay" --target ios-arm64 -o "$W/shared.o" 2> "$W/err" && python3 -I check_macho.py "$W/shared.o" 2 _main > /dev/null 2>> "$W/err"
then ok; else bad "a C library function okay.core uses too: $(head -3 "$W/err")"; fi
echo "ios: $pass passed, $fail failed"
[[ "$fail" == 0 ]]
