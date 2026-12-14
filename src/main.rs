//! Builds `index.html` from `data/milestones.toml`, `data/players.toml`
//! and `templates/page.html`.
//!
//!     cargo run --release            # build index.html
//!     cargo run --release -- --check # fail if index.html is out of date (CI)

use serde::Deserialize;
use std::collections::{BTreeMap, HashSet};
use std::fmt::Write as _;
use std::{env, fs, process};

const MILESTONES: &str = "data/milestones.toml";
const PLAYERS: &str = "data/players.toml";
const TEMPLATE: &str = "templates/page.html";
const OUTPUT: &str = "index.html";

const MONTHS: [&str; 12] = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

#[derive(Deserialize)]
struct MilestoneFile {
    milestone: Vec<Milestone>,
}

#[derive(Deserialize)]
struct Milestone {
    id: String,
    date: String,
    kind: Kind,
    title: String,
    stat: String,
    stat_label: String,
    body: String,
    source: String,
    source_url: String,
}

#[derive(Deserialize)]
struct PlayerFile {
    player: Vec<Player>,
}

#[derive(Deserialize)]
struct Player {
    name: String,
    role: String,
    highlight: String,
    stat: String,
    stat_label: String,
    milestone: Option<String>,
}

#[derive(Deserialize, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
enum Kind {
    Foundation,
    Debut,
    Win,
    Record,
    Women,
    Growth,
}

impl Kind {
    const ALL: [Kind; 6] = [Kind::Foundation, Kind::Debut, Kind::Win, Kind::Record, Kind::Women, Kind::Growth];
    fn slug(self) -> &'static str {
        match self {
            Kind::Foundation => "foundation",
            Kind::Debut => "debut",
            Kind::Win => "win",
            Kind::Record => "record",
            Kind::Women => "women",
            Kind::Growth => "growth",
        }
    }
    fn label(self) -> &'static str {
        match self {
            Kind::Foundation => "Foundations",
            Kind::Debut => "Big stage",
            Kind::Win => "Famous wins",
            Kind::Record => "World records",
            Kind::Women => "Women's cricket",
            Kind::Growth => "Growth",
        }
    }
}

/// Parsed "YYYY", "YYYY-MM" or "YYYY-MM-DD".
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
struct Date {
    y: u16,
    m: u8,
    d: u8,
}

impl Date {
    fn parse(s: &str) -> Option<Date> {
        let mut it = s.split('-');
        let y: u16 = it.next()?.parse().ok()?;
        let m: u8 = it.next().map_or(Some(0), |v| v.parse().ok())?;
        let d: u8 = it.next().map_or(Some(0), |v| v.parse().ok())?;
        if it.next().is_some() || m > 12 || d > 31 || (m == 0 && d != 0) || !(1900..=2100).contains(&y) {
            return None;
        }
        Some(Date { y, m, d })
    }
    /// True if `self` is definitely earlier than `other`, comparing only the parts both dates have
    /// ("2014-03" is not earlier than "2014-03-16", since either could come first).
    fn surely_before(self, other: Date) -> bool {
        if self.y != other.y {
            return self.y < other.y;
        }
        if self.m == 0 || other.m == 0 || self.m != other.m {
            return self.m != 0 && other.m != 0 && self.m < other.m;
        }
        self.d != 0 && other.d != 0 && self.d < other.d
    }
    fn pretty(self) -> String {
        match (self.m, self.d) {
            (0, _) => self.y.to_string(),
            (m, 0) => format!("{} {}", MONTHS[m as usize - 1], self.y),
            (m, d) => format!("{d} {} {}", MONTHS[m as usize - 1], self.y),
        }
    }
}

fn esc(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(c),
        }
    }
    out
}

fn validate(ms: &[Milestone], ps: &[Player]) -> Result<Vec<Date>, String> {
    let mut errors = Vec::new();
    let mut ids = HashSet::new();
    let mut dates = Vec::new();
    let mut prev: Option<(Date, &str)> = None;
    for m in ms {
        if m.id.is_empty() || !m.id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') {
            errors.push(format!("id {:?} must use lowercase letters, digits and '-'", m.id));
        }
        if !ids.insert(m.id.as_str()) {
            errors.push(format!("id {:?} is used twice", m.id));
        }
        if !m.source_url.starts_with("https://") {
            errors.push(format!("{}: source_url must start with https://", m.id));
        }
        for (f, v) in [("title", &m.title), ("stat", &m.stat), ("body", &m.body), ("source", &m.source)] {
            if v.trim().is_empty() {
                errors.push(format!("{}: {f} is empty", m.id));
            }
        }
        match Date::parse(&m.date) {
            Some(d) => {
                if let Some((p, pid)) = prev {
                    if d.surely_before(p) {
                        errors.push(format!("{} ({}) comes before {} ({}); keep milestones in date order", m.id, m.date, pid, p.pretty()));
                    }
                }
                prev = Some((d, &m.id));
                dates.push(d);
            }
            None => errors.push(format!("{}: date {:?} should be YYYY, YYYY-MM or YYYY-MM-DD", m.id, m.date)),
        }
    }
    for p in ps {
        if let Some(mid) = &p.milestone {
            if !ids.contains(mid.as_str()) {
                errors.push(format!("player {:?} links to milestone {:?}, which doesn't exist", p.name, mid));
            }
        }
    }
    if errors.is_empty() { Ok(dates) } else { Err(errors.join("\n  • ")) }
}

fn render(ms: &[Milestone], dates: &[Date], ps: &[Player]) -> BTreeMap<&'static str, String> {
    let mut out = BTreeMap::new();

    // Filter chips with counts.
    let mut chips = format!("<button class=\"chip on\" data-kind=\"all\" aria-pressed=\"true\">All <b>{}</b></button>", ms.len());
    for k in Kind::ALL {
        let n = ms.iter().filter(|m| m.kind == k).count();
        if n > 0 {
            let _ = write!(
                chips,
                "<button class=\"chip k-{s}\" data-kind=\"{s}\" aria-pressed=\"false\">{l} <b>{n}</b></button>",
                s = k.slug(),
                l = k.label()
            );
        }
    }
    out.insert("CHIPS", chips);

    // Timeline grouped by year.
    let mut tl = String::new();
    let mut year = 0;
    for (i, (m, d)) in ms.iter().zip(dates).enumerate() {
        if d.y != year {
            if year != 0 {
                tl.push_str("</ol></li>\n");
            }
            year = d.y;
            let _ = write!(tl, "<li class=\"year\" data-year=\"{y}\"><h3 class=\"yr\"><span>{y}</span></h3><ol class=\"moments\">", y = d.y);
        }
        let side = if i % 2 == 0 { "l" } else { "r" };
        let _ = write!(
            tl,
            "<li class=\"moment k-{k} {side}\" id=\"m-{id}\" data-kind=\"{k}\" data-date=\"{date}\" data-stat=\"{stat}\" data-stat-label=\"{sl}\" data-title=\"{title}\">\
             <article class=\"card\">\
             <header><span class=\"badge\">{kl}</span><time datetime=\"{iso}\">{date}</time></header>\
             <p class=\"stat\"><b>{stat}</b><span>{sl}</span></p>\
             <h4>{title}</h4><p class=\"body\">{body}</p>\
             <footer><a class=\"src\" href=\"{url}\" target=\"_blank\" rel=\"noopener\">Source: {src}</a>\
             <span class=\"acts\"><button class=\"act share\" type=\"button\" aria-label=\"Share card for: {title}\">Share card</button>\
             <a class=\"act link\" href=\"#m-{id}\" aria-label=\"Link to this moment\">#</a></span></footer>\
             </article></li>",
            k = m.kind.slug(),
            kl = m.kind.label(),
            id = esc(&m.id),
            iso = esc(&m.date),
            date = d.pretty(),
            stat = esc(&m.stat),
            sl = esc(&m.stat_label),
            title = esc(&m.title),
            body = esc(&m.body),
            url = esc(&m.source_url),
            src = esc(&m.source),
        );
    }
    if year != 0 {
        tl.push_str("</ol></li>\n");
    }
    out.insert("TIMELINE", tl);

    // Players.
    let mut pl = String::new();
    for p in ps {
        let link = p.milestone.as_ref().map(|m| format!("<a class=\"to\" href=\"#m-{}\">See the moment →</a>", esc(m))).unwrap_or_default();
        let _ = write!(
            pl,
            "<li class=\"player\"><p class=\"pstat\"><b>{stat}</b><span>{sl}</span></p><h4>{name}</h4><p class=\"role\">{role}</p><p class=\"hl\">{hl}</p>{link}</li>",
            stat = esc(&p.stat),
            sl = esc(&p.stat_label),
            name = esc(&p.name),
            role = esc(&p.role),
            hl = esc(&p.highlight),
        );
    }
    out.insert("PLAYERS", pl);

    // Headline numbers, all derived from the data.
    let first = dates.first().map_or(0, |d| d.y);
    let last = dates.last().map_or(0, |d| d.y);
    let records = ms.iter().filter(|m| m.kind == Kind::Record).count();
    let since_t20i = ms
        .iter()
        .zip(dates)
        .find(|(m, _)| m.id == "first-t20i")
        .map(|(_, d)| last.saturating_sub(d.y))
        .unwrap_or(0);
    out.insert("N_MILESTONES", ms.len().to_string());
    out.insert("FIRST_YEAR", first.to_string());
    out.insert("LAST_YEAR", last.to_string());
    out.insert("N_RECORDS", records.to_string());
    out.insert("SINCE_T20I", since_t20i.to_string());
    out.insert("SPAN", (last - first).to_string());
    out
}

fn build() -> Result<(String, usize), String> {
    let raw = fs::read_to_string(MILESTONES).map_err(|e| format!("can't read {MILESTONES}: {e}"))?;
    let ms: MilestoneFile = toml::from_str(&raw).map_err(|e| format!("{MILESTONES} has an error:\n{e}"))?;
    let raw = fs::read_to_string(PLAYERS).map_err(|e| format!("can't read {PLAYERS}: {e}"))?;
    let ps: PlayerFile = toml::from_str(&raw).map_err(|e| format!("{PLAYERS} has an error:\n{e}"))?;
    let dates = validate(&ms.milestone, &ps.player).map_err(|e| format!("needs fixing:\n  • {e}"))?;

    let mut page = fs::read_to_string(TEMPLATE).map_err(|e| format!("can't read {TEMPLATE}: {e}"))?;
    page = page.replace("{{GENERATED_NOTE}}", "Generated by the Rust builder from data/*.toml. Do not edit by hand; run `cargo run --release`.");
    for (k, v) in render(&ms.milestone, &dates, &ps.player) {
        page = page.replace(&format!("{{{{{k}}}}}"), &v);
    }
    if let Some(pos) = page.find("{{") {
        let end = page[pos..].find("}}").map_or(pos + 20, |e| pos + e + 2);
        return Err(format!("{TEMPLATE} has an unknown placeholder {}", &page[pos..end]));
    }
    Ok((page, ms.milestone.len()))
}

fn main() {
    let check = env::args().any(|a| a == "--check");
    match build() {
        Ok((page, n)) => {
            if check {
                if fs::read_to_string(OUTPUT).unwrap_or_default() != page {
                    eprintln!("✗ {OUTPUT} is out of date. Run `cargo run --release` and commit the result.");
                    process::exit(1);
                }
                println!("✓ {OUTPUT} is up to date ({n} milestones)");
            } else if let Err(e) = fs::write(OUTPUT, page) {
                eprintln!("✗ can't write {OUTPUT}: {e}");
                process::exit(1);
            } else {
                println!("✓ Built {OUTPUT}: {n} milestones");
            }
        }
        Err(e) => {
            eprintln!("✗ {e}");
            process::exit(1);
        }
    }
}
