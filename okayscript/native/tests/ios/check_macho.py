#!/usr/bin/env python3
"""Checks an arm64 Mach-O object `okayscript build --target ios-arm64|ios-sim-arm64` wrote, from Apple's <mach-o/loader.h>,
<mach-o/nlist.h> and <mach-o/arm64/reloc.h>: check_macho.py <file.o> <platform number> <symbol it must define>..."""
import struct
import sys


def main():
    path, platform, wanted = sys.argv[1], int(sys.argv[2]), set(sys.argv[3:])
    d = open(path, "rb").read()
    magic, cpu, sub, kind, ncmds, size, flags, _ = struct.unpack_from("<8I", d, 0)
    assert (magic, cpu, sub, kind) == (0xFEEDFACF, 0x0100000C, 0, 1), "not an arm64 MH_OBJECT"
    at, sections, seen = 32, [], {}
    for _ in range(ncmds):
        cmd, n = struct.unpack_from("<2I", d, at)
        assert n % 8 == 0 and at + n <= 32 + size, "a load command out of place"
        seen[cmd] = at
        if cmd == 0x19:  # LC_SEGMENT_64
            count = struct.unpack_from("<I", d, at + 64)[0]
            for i in range(count):
                s = at + 72 + 80 * i
                addr, length, off, align, reloff, nreloc, sflags = struct.unpack_from("<2Q5I", d, s + 32)
                name = d[s:s + 16].rstrip(b"\0").decode()
                assert addr % (1 << align) == 0 and off + length <= len(d), f"{name}: out of the file or not aligned"
                sections.append((name, addr, length, off, reloff, nreloc))
        at += n
    assert at == 32 + size, "sizeofcmds"
    assert 0x32 in seen and struct.unpack_from("<2I", d, seen[0x32] + 8) == (platform, 15 << 16), "LC_BUILD_VERSION"
    symoff, nsyms, stroff, strsize = struct.unpack_from("<4I", d, seen[2] + 8)
    names, defined, undefined = [], set(), set()
    for i in range(nsyms):
        strx, ntype, sect, _desc, value = struct.unpack_from("<IBBHQ", d, symoff + 16 * i)
        name = d[stroff + strx:d.index(b"\0", stroff + strx)].decode()
        assert strx < strsize, "a name outside the string table"
        names.append(name)
        if ntype & 1:
            (defined if ntype & 0x0E else undefined).add(name)
        if ntype & 0x0E:
            _, addr, length = sections[sect - 1][:3]
            assert addr <= value <= addr + length, f"{name}: outside its section"
    lo, nlo, ext, next_, und, nund = struct.unpack_from("<6I", d, seen[0xB] + 8)
    assert (lo, ext, und, und + nund) == (0, nlo, nlo + next_, nsyms), "LC_DYSYMTAB's groups"
    assert wanted <= defined, f"does not define {wanted - defined}"
    text = sections[0]
    for name, _, length, off, reloff, nreloc in sections:
        after = None
        for i in range(nreloc):
            where, word = struct.unpack_from("<iI", d, reloff + 8 * i)
            symbol, pcrel, rlen, extern, rtype = word & 0xFFFFFF, word >> 24 & 1, word >> 25 & 3, word >> 27 & 1, word >> 28
            assert 0 <= where < length, f"{name}: a relocation outside it"
            insn = struct.unpack_from("<I", d, off + where)[0]
            if rtype == 0:
                assert rlen == 3 and extern and not pcrel, "ARM64_RELOC_UNSIGNED"
            elif rtype == 2:
                assert insn & 0x7C000000 == 0x14000000 and pcrel and extern and name == text[0], "BRANCH26 not on b/bl"
            elif rtype in (3, 5):
                assert insn & 0x9F000000 == 0x90000000 and pcrel, "PAGE21 not on adrp"
            elif rtype in (4, 6):
                assert insn & 0x1F000000 in (0x11000000, 0x19000000, 0x1D000000) and not pcrel, "PAGEOFF12 on another instruction"
            else:
                assert rtype == 10, f"relocation type {rtype}"
                after = where
                continue
            assert symbol < nsyms, "a relocation's symbol"
            assert after is None or after == where, "ARM64_RELOC_ADDEND not followed by its relocation"
            after = None
        assert after is None
    print(" ".join(sorted(undefined)))


main()
