//! Lets the browser open a .torrent file with Portunus's own parser.
//! It only reads the file. It never connects to anything.
use portunus_bencode::{parse_spanned_with_limits, Limits, SpannedKind, SpannedValue};
use std::fmt::Write;

const MAX_INPUT: usize = 8 << 20;
const MAX_FILES: usize = 500;

fn get<'v, 'i>(v: &'v SpannedValue<'i>, key: &str) -> Option<&'v SpannedValue<'i>> {
    match v.kind() {
        SpannedKind::Dictionary(d) => d.get(key.as_bytes()),
        _ => None,
    }
}
fn int(v: Option<&SpannedValue<'_>>) -> Option<i64> {
    match v?.kind() {
        SpannedKind::Integer(n) => Some(*n),
        _ => None,
    }
}
fn bytes<'i>(v: Option<&SpannedValue<'i>>) -> Option<&'i [u8]> {
    match v?.kind() {
        SpannedKind::Bytes(b) => Some(b),
        _ => None,
    }
}
fn list<'v, 'i>(v: Option<&'v SpannedValue<'i>>) -> &'v [SpannedValue<'i>] {
    match v.map(SpannedValue::kind) {
        Some(SpannedKind::List(l)) => l,
        _ => &[],
    }
}

/// Writes text as a JSON string.
fn quote(out: &mut String, raw: &[u8]) {
    out.push('"');
    for c in String::from_utf8_lossy(raw).chars().take(400) {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            c if u32::from(c) < 0x20 => {
                let _ = write!(out, "\\u{:04x}", u32::from(c));
            }
            c => out.push(c),
        }
    }
    out.push('"');
}
fn problem(text: &str) -> String {
    let mut out = String::from("{\"error\":");
    quote(&mut out, text.as_bytes());
    out.push('}');
    out
}

fn inspect(input: &[u8]) -> String {
    let limits = Limits::new(MAX_INPUT, 32, 200_000, MAX_INPUT);
    let root = match parse_spanned_with_limits(input, limits) {
        Ok(v) => v,
        Err(e) => return problem(&e.to_string()),
    };
    let Some(info) = get(&root, "info") else {
        return problem("there is no info section, so this is not a torrent file");
    };
    let piece = int(get(info, "piece length")).unwrap_or(0);
    let Some(hashes) = bytes(get(info, "pieces")) else {
        return problem("this uses the newer version 2 format, which is not supported here");
    };
    if piece <= 0 || hashes.len() % 20 != 0 {
        return problem("the piece list is damaged");
    }

    let mut out = String::from("{\"name\":");
    quote(&mut out, bytes(get(info, "name")).unwrap_or_default());
    let (mut total, mut count) = (0_i64, 0_usize);
    out.push_str(",\"files\":[");
    let files = list(get(info, "files"));
    if let Some(size) = int(get(info, "length")) {
        if size < 0 {
            return problem("a file has a negative size");
        }
        (total, count) = (size, 1);
        out.push_str("{\"path\":");
        quote(&mut out, bytes(get(info, "name")).unwrap_or_default());
        let _ = write!(out, ",\"size\":{size}}}");
    }
    for f in files {
        let size = int(get(f, "length")).unwrap_or(-1);
        let Some(sum) = total.checked_add(size).filter(|_| size >= 0) else {
            return problem("a file has an impossible size");
        };
        total = sum;
        if count < MAX_FILES {
            if count > 0 {
                out.push(',');
            }
            let path: Vec<_> = list(get(f, "path")).iter().filter_map(|p| bytes(Some(p))).collect();
            out.push_str("{\"path\":");
            quote(&mut out, &path.join(&b'/'));
            let _ = write!(out, ",\"size\":{size}}}");
        }
        count += 1;
    }
    let span = info.span();
    let _ = write!(
        out,
        "],\"count\":{count},\"total\":{total},\"piece\":{piece},\"pieces\":{},\"private\":{},\"created\":{},\"info\":[{},{}],\"trackers\":[",
        hashes.len() / 20,
        int(get(info, "private")) == Some(1),
        int(get(&root, "creation date")).unwrap_or(0),
        span.start,
        span.end
    );
    let mut seen: Vec<&[u8]> = bytes(get(&root, "announce")).into_iter().collect();
    for tier in list(get(&root, "announce-list")) {
        for t in list(Some(tier)).iter().filter_map(|t| bytes(Some(t))) {
            if !seen.contains(&t) && seen.len() < 50 {
                seen.push(t);
            }
        }
    }
    for (n, t) in seen.iter().enumerate() {
        if n > 0 {
            out.push(',');
        }
        quote(&mut out, t);
    }
    out.push_str("],\"comment\":");
    quote(&mut out, bytes(get(&root, "comment")).unwrap_or_default());
    out.push_str(",\"by\":");
    quote(&mut out, bytes(get(&root, "created by")).unwrap_or_default());
    out.push('}');
    out
}

/// Gives the page room to copy a file into.
#[no_mangle]
pub extern "C" fn torrent_room(len: usize) -> *mut u8 {
    Box::into_raw(vec![0_u8; len].into_boxed_slice()).cast()
}

/// Reads the file at `ptr` and returns where the answer is: length in the high
/// half, address in the low half.
///
/// # Safety
/// `ptr` and `len` must come from one call to [`torrent_room`], used once.
#[no_mangle]
pub unsafe extern "C" fn torrent_read(ptr: *mut u8, len: usize) -> u64 {
    let input = Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len));
    let answer = inspect(&input).into_bytes().into_boxed_slice();
    let size = answer.len() as u64;
    size << 32 | Box::into_raw(answer).cast::<u8>() as u64
}

#[cfg(test)]
mod tests {
    use super::inspect;

    #[test]
    fn reads_and_refuses() {
        let one = inspect(b"d8:announce3:udp4:infod6:lengthi5e4:name3:a\"b12:piece lengthi4e6:pieces20:aaaaaaaaaaaaaaaaaaaaee");
        assert!(one.contains("\"name\":\"a\\\"b\"") && one.contains("\"total\":5") && one.contains("\"trackers\":[\"udp\"]"), "{one}");
        for bad in [&b""[..], b"hello", b"d4:infoi1ee", b"de", b"d4:infod6:lengthi-5e12:piece lengthi4e6:pieces0:ee", b"d4:infod5:filesld6:lengthi9223372036854775807eed6:lengthi9eee12:piece lengthi4e6:pieces0:ee"] {
            assert!(inspect(bad).starts_with("{\"error\""), "{}", inspect(bad));
        }
    }
}
