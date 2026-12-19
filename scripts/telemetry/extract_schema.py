"""Read the telemetry schema embedded in StarCitizen.exe and write it as .proto files.

Usage: python scripts/telemetry/extract_schema.py [StarCitizen.exe] [out_dir]
Run through `npm run telemetry-schema` on patch day.
"""
import mmap
import sys
from pathlib import Path

from google.protobuf import descriptor_pb2

EXE = Path(sys.argv[1] if len(sys.argv) > 1 else r"C:\Program Files\Roberts Space Industries\StarCitizen\LIVE\Bin64\StarCitizen.exe")
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else r"scripts\bp-dumper-go\internal\telemetry\proto")
NAMES = ["sc/game/telemetry/v1/types.proto", "sc/game/telemetry/v1/api.proto"]
GO_PACKAGE = "github.com/Sinedrone-Sentinel/dumpers_repo/scripts/bp-dumper-go/internal/telemetry/telemetrypb"


def varint(b, i):
    shift = val = 0
    while True:
        c = b[i]
        i += 1
        val |= (c & 0x7F) << shift
        if c < 0x80:
            return val, i
        shift += 7
        if shift > 63:
            raise ValueError


def descriptor_end(b, start):
    i, last_ok = start, start
    while i < len(b):
        try:
            tag, j = varint(b, i)
        except (ValueError, IndexError):
            break
        field, wire = tag >> 3, tag & 7
        if not (1 <= field <= 14) or wire not in (0, 2):
            break
        if wire == 0:
            _, j = varint(b, j)
        else:
            ln, j = varint(b, j)
            j += ln
        if j > len(b):
            break
        i = last_ok = j
    return last_ok


def extract(m, name):
    needle = b"\x0a" + bytes([len(name)]) + name.encode()
    pos = m.find(needle)
    while pos != -1:
        end = descriptor_end(m, pos)
        fd = descriptor_pb2.FileDescriptorProto()
        try:
            fd.ParseFromString(m[pos:end])
            if fd.package and (fd.message_type or fd.service):
                return fd
        except Exception:
            pass
        pos = m.find(needle, pos + 1)
    raise SystemExit(f"{name} not found in {EXE}")


def type_name(f, pkg):
    T = descriptor_pb2.FieldDescriptorProto
    if f.type in (T.TYPE_MESSAGE, T.TYPE_ENUM):
        return f.type_name.removeprefix("." + pkg + ".")
    return {
        T.TYPE_DOUBLE: "double", T.TYPE_FLOAT: "float", T.TYPE_INT64: "int64", T.TYPE_UINT64: "uint64",
        T.TYPE_INT32: "int32", T.TYPE_UINT32: "uint32", T.TYPE_BOOL: "bool", T.TYPE_STRING: "string",
        T.TYPE_BYTES: "bytes", T.TYPE_SINT32: "sint32", T.TYPE_SINT64: "sint64", T.TYPE_FIXED32: "fixed32",
        T.TYPE_FIXED64: "fixed64",
    }[f.type]


def enum_text(e, ind):
    lines = [f"{ind}enum {e.name} {{"] + [f"{ind}  {v.name} = {v.number};" for v in e.value]
    lines += [
        f"{ind}  reserved {r.start};" if r.start == r.end else f"{ind}  reserved {r.start} to {r.end};"
        for r in e.reserved_range
    ]
    return lines + [f"{ind}}}"]


def msg_text(m, pkg, ind=""):
    L = descriptor_pb2.FieldDescriptorProto
    lines = [f"{ind}message {m.name} {{"]
    for e in m.enum_type:
        lines += enum_text(e, ind + "  ")
    for n in m.nested_type:
        lines += msg_text(n, pkg, ind + "  ")
    for r in m.reserved_range:
        lines.append(
            f"{ind}  reserved {r.start};" if r.end == r.start + 1 else f"{ind}  reserved {r.start} to {r.end - 1};"
        )
    for f in m.field:
        label = "repeated " if f.label == L.LABEL_REPEATED else ("optional " if f.proto3_optional else "")
        lines.append(f"{ind}  {label}{type_name(f, pkg)} {f.name} = {f.number};")
    return lines + [f"{ind}}}"]


def proto_text(fd):
    out = [
        f"// Read from {EXE.name}. Regenerate after each game patch with npm run telemetry-schema.",
        f'syntax = "{fd.syntax or "proto2"}";',
        "",
        f"package {fd.package};",
        "",
        f'option go_package = "{GO_PACKAGE}";',
        "",
    ]
    out += [f'import "{d}";' for d in fd.dependency] + ([""] if fd.dependency else [])
    for e in fd.enum_type:
        out += enum_text(e, "") + [""]
    for m in fd.message_type:
        out += msg_text(m, fd.package) + [""]
    for s in fd.service:
        out.append(f"service {s.name} {{")
        for meth in s.method:
            stream = "stream " if meth.server_streaming else ""
            arg = meth.input_type.removeprefix("." + fd.package + ".")
            ret = meth.output_type.removeprefix("." + fd.package + ".")
            out.append(f"  rpc {meth.name}({arg}) returns ({stream}{ret}) {{}}")
        out.append("}")
    return "\n".join(out) + "\n"


with open(EXE, "rb") as f:
    m = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
    for name in NAMES:
        fd = extract(m, name)
        p = OUT / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(proto_text(fd), encoding="utf-8", newline="\n")
        print(name, len(fd.message_type), "messages", len(fd.enum_type), "enums", len(fd.service), "services")
