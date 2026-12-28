#pragma once

#include "arm64/c_edge.hpp"
#include "ir/ir.hpp"

#include <string>
#include <vector>

namespace okaycodegen {
namespace arm64 {

// A whole module as a relocatable Mach-O object (MH_OBJECT, arm64) for Apple's linker: an iPhone's (`simulator` false) or
// the iPhone simulator's on an Apple silicon Mac. The same code and AAPCS64 edge stubs as elfObject (linux_elf.hpp); only
// the file differs: C symbols start with '_', the read-only data lies in __DATA,__const (it may hold addresses, which
// the loader must be able to fix), and the references are ARM64_RELOC_* relocations against symbols. Thread-local items
// are ordinary data: an iOS program of OkayScript has one thread (the checker refuses the others). Empty with the reason
// in `error`.
std::vector<unsigned char> machoObject(const Module& m, std::string& error, bool simulator, const std::vector<CEdge>& edges);

}  // namespace arm64
}  // namespace okaycodegen
