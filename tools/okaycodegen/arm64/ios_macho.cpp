// The Mach-O object writer for iOS (ios_macho.hpp). Written from Apple's "OS X ABI Mach-O File Format Reference" and the
// constants its public headers document (<mach-o/loader.h>, <mach-o/nlist.h>, <mach-o/arm64/reloc.h>), and "Writing ARM64
// code for Apple platforms". Our own code.
#include "arm64/ios_macho.hpp"

#include "arm64/encode.hpp"
#include "arm64/select.hpp"
#include "obj/elf.hpp"
#include "obj/image.hpp"

#include <map>

namespace okaycodegen {
namespace arm64 {
namespace {

using Bytes = std::vector<unsigned char>;

void put32(Bytes& b, std::uint32_t v) {
    for (int i = 0; i < 4; ++i) b.push_back(static_cast<unsigned char>(v >> (8 * i)));
}
void put64(Bytes& b, std::uint64_t v) {
    put32(b, static_cast<std::uint32_t>(v));
    put32(b, static_cast<std::uint32_t>(v >> 32));
}
void putName(Bytes& b, const std::string& s) {  // a 16-byte segment or section name
    for (std::size_t i = 0; i < 16; ++i) b.push_back(i < s.size() ? static_cast<unsigned char>(s[i]) : 0);
}

struct Section {
    const char* segment;
    const char* name;
    std::uint32_t flags;
    std::size_t from, to;  // in Image::bytes
    std::uint64_t addr = 0;
    std::uint32_t fileAt = 0, relocAt = 0, relocs = 0;
    Bytes bytes, reloc;
};

// enum reloc_type_arm64
enum { kUnsigned = 0, kBranch26 = 2, kPage21 = 3, kPageOff12 = 4, kGotPage21 = 5, kGotPageOff12 = 6 };

}  // namespace

std::vector<unsigned char> machoObject(const Module& source, std::string& error, bool simulator,
                                       const std::vector<CEdge>& edges) {
    Module m = source;
    for (Global& g : m.globals) g.tls = false;
    for (Function& f : m.funcs)
        for (Block& b : f.blocks)
            for (Inst& in : b.code) in.tls = false;
    Image im;
    im.arch = Arch::Arm64;
    for (const Function& f : m.funcs) selectFunction(im, f);
    for (const CEdge& e : edges) writeCEdge(im, e);
    im.textEnd = im.bytes.size();
    layoutData(im, m);
    if (im.bad || !resolveLocal(im) || im.bad) {
        error = im.why;
        return {};
    }

    // S_ATTR_PURE_INSTRUCTIONS | S_ATTR_SOME_INSTRUCTIONS on the code
    Section secs[3] = {{"__TEXT", "__text", 0x80000400u, 0, im.textEnd, 0, 0, 0, 0, {}, {}},
                       {"__DATA", "__const", 0, im.roStart, im.roEnd, 0, 0, 0, 0, {}, {}},
                       {"__DATA", "__data", 0, im.dataStart, im.dataEnd, 0, 0, 0, 0, {}, {}}};
    std::uint64_t vm = 0;
    for (Section& s : secs) {
        if (s.to < s.from) s.to = s.from;
        s.bytes.assign(im.bytes.begin() + static_cast<std::ptrdiff_t>(s.from), im.bytes.begin() + static_cast<std::ptrdiff_t>(s.to));
        vm = (vm + 15) & ~std::uint64_t{15};
        s.addr = vm;
        vm += s.bytes.size();
    }

    // Symbols in the order LC_DYSYMTAB wants: the file's own, the ones it exports, the ones it needs (nlist_64).
    std::string strings(1, '\0');
    Bytes syms;
    std::map<std::string, std::uint32_t> index;
    std::uint32_t count = 0;
    auto addSym = [&](const std::string& name, unsigned type, unsigned sect, std::uint64_t value) {
        put32(syms, static_cast<std::uint32_t>(strings.size()));
        strings += "_" + name;
        strings.push_back('\0');
        syms.push_back(static_cast<unsigned char>(type));
        syms.push_back(static_cast<unsigned char>(sect));
        syms.push_back(0);  // n_desc
        syms.push_back(0);
        put64(syms, value);
        index[name] = count++;
    };
    std::uint32_t locals = 0;
    for (int pass = 0; pass < 2; ++pass) {
        for (const Image::Pub& p : im.pubs) {
            if (p.global != (pass == 1)) continue;
            if (p.sec < 1 || p.sec > 3) {
                error = "a symbol in a section Mach-O objects do not have here: " + p.name;
                return {};
            }
            const unsigned visibility = !p.global ? 0u : p.hidden ? 0x11u : 0x01u;  // N_EXT, N_PEXT
            addSym(p.name, 0x0eu | visibility, static_cast<unsigned>(p.sec), secs[p.sec - 1].addr + p.off);
        }
        if (pass == 0) locals = count;
    }
    const std::uint32_t defined = count;

    for (const Fix& f : im.fixes) {
        if (f.kind == FixKind::A64Jump26 || f.kind == FixKind::A64Branch19) continue;  // resolved in the image
        const bool ours = index.count(f.target) != 0 && index[f.target] < defined;
        Section* s = nullptr;
        for (Section& c : secs)
            if (f.at >= c.from && f.at < c.to) s = &c;
        if (!s) continue;
        std::uint32_t type = kUnsigned, pcrel = 0, length = 2;
        switch (f.kind) {
        case FixKind::Abs64: length = 3; break;
        case FixKind::A64Call26: type = kBranch26; pcrel = 1; break;
        case FixKind::A64AdrpHi21: type = ours ? kPage21 : kGotPage21; pcrel = 1; break;
        case FixKind::A64AddLo12: type = ours ? kPageOff12 : kGotPageOff12; break;
        case FixKind::A64Ldst8:
        case FixKind::A64Ldst16:
        case FixKind::A64Ldst32:
        case FixKind::A64Ldst64: type = kPageOff12; break;
        default:
            error = "a reference Mach-O objects have no relocation for (" + f.target + ")";
            return {};
        }
        if (type == kGotPageOff12) {
            // the address of something another library defines is loaded from the table the loader fills in:
            // add xd, xn, #lo12 becomes ldr xd, [xn, #lo12]
            const std::size_t at = f.at - s->from;
            const std::uint32_t w = 0xF9400000u | ((s->bytes[at] | static_cast<std::uint32_t>(s->bytes[at + 1]) << 8) & 0x3FFu);
            for (std::size_t i = 0; i < 4; ++i) s->bytes[at + i] = static_cast<unsigned char>(w >> (8 * i));
        }
        if (!index.count(f.target)) addSym(f.target, 0x01, 0, 0);  // N_UNDF | N_EXT
        put32(s->reloc, static_cast<std::uint32_t>(f.at - s->from));
        put32(s->reloc, index[f.target] | pcrel << 24 | length << 25 | 1u << 27 | type << 28);  // r_extern
        ++s->relocs;
    }

    const std::uint32_t commands = 72 + 3 * 80 + 24 + 24 + 80;
    std::uint32_t at = 32 + commands;
    auto align = [&](std::uint32_t n) { at = (at + n - 1) & ~(n - 1); };
    align(16);
    const std::uint32_t firstByte = at;
    for (Section& s : secs) {
        s.fileAt = firstByte + static_cast<std::uint32_t>(s.addr);
        at = s.fileAt + static_cast<std::uint32_t>(s.bytes.size());
    }
    const std::uint32_t contents = at - firstByte;
    for (Section& s : secs) {
        align(8);
        s.relocAt = at;
        at += static_cast<std::uint32_t>(s.reloc.size());
    }
    align(8);
    const std::uint32_t symAt = at;
    const std::uint32_t strAt = at + static_cast<std::uint32_t>(syms.size());

    Bytes out;
    // mach_header_64: MH_MAGIC_64, CPU_TYPE_ARM64, all arm64 CPUs, MH_OBJECT
    for (std::uint32_t v : {0xfeedfacfu, 0x0100000cu, 0u, 1u, 4u, commands, 0u, 0u}) put32(out, v);
    put32(out, 0x19);  // LC_SEGMENT_64: one unnamed segment, as every object has
    put32(out, 72 + 3 * 80);
    putName(out, "");
    put64(out, 0);
    put64(out, vm);
    put64(out, firstByte);
    put64(out, contents);
    for (std::uint32_t v : {7u, 7u, 3u, 0u}) put32(out, v);
    for (const Section& s : secs) {
        putName(out, s.name);
        putName(out, s.segment);
        put64(out, s.addr);
        put64(out, s.bytes.size());
        for (std::uint32_t v : {s.fileAt, 4u, s.relocs ? s.relocAt : 0u, s.relocs, s.flags, 0u, 0u, 0u}) put32(out, v);
    }
    // LC_BUILD_VERSION: PLATFORM_IOS 2 or PLATFORM_IOSSIMULATOR 7, iOS 15.0 or later, no SDK named
    for (std::uint32_t v : {0x32u, 24u, simulator ? 7u : 2u, 15u << 16, 0u, 0u}) put32(out, v);
    for (std::uint32_t v : {0x2u, 24u, symAt, count, strAt, static_cast<std::uint32_t>(strings.size())}) put32(out, v);
    put32(out, 0xb);  // LC_DYSYMTAB
    put32(out, 80);
    for (std::uint32_t v : {0u, locals, locals, defined - locals, defined, count - defined}) put32(out, v);
    for (int i = 0; i < 12; ++i) put32(out, 0);
    auto padTo = [&](std::uint32_t n) { out.resize(n, 0); };
    for (const Section& s : secs) {
        padTo(s.fileAt);
        out.insert(out.end(), s.bytes.begin(), s.bytes.end());
    }
    for (const Section& s : secs) {
        padTo(s.relocAt);
        out.insert(out.end(), s.reloc.begin(), s.reloc.end());
    }
    padTo(symAt);
    out.insert(out.end(), syms.begin(), syms.end());
    out.insert(out.end(), strings.begin(), strings.end());
    return out;
}

}  // namespace arm64
}  // namespace okaycodegen
