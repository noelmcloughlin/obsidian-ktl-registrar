// affordances.ts - project a bundle's LOKF facts into Obsidian-native
// conventions (opt-in, reversible). Import-free and Node-tested: callers hand in
// already-resolved inputs (the Obsidian link text is computed in main.ts) and
// this returns the managed-block content and the document to write. This is a
// one-way PROJECTION - it never touches LOKF frontmatter, only adds Obsidian
// affordances a non-Obsidian consumer can ignore: a per-concept block carrying a
// Diátaxis `#genre` tag and a "Related" wikilink list (so `genre` groups in the
// tag pane and typed relations light up the graph and backlinks), and a bundle
// Diátaxis map (so the `genre` facet becomes a Map of Content). Each block is
// marker-delimited, so a re-run regenerates it in place rather than appending,
// and human prose around it is never disturbed.

export interface RelatedLink {
  predicate: string;
  /** Obsidian shortest link text for the target concept (from main.ts). */
  linktext: string;
}

export interface DiataxisEntry {
  /** Canonical LOKF genre: tutorial | how-to | reference | explanation. */
  genre: string;
  linktext: string;
}

const RELATED_START = "<!-- lokf:related -->";
const RELATED_END = "<!-- /lokf:related -->";
const DIATAXIS_START = "<!-- lokf:diataxis -->";
const DIATAXIS_END = "<!-- /lokf:diataxis -->";

// The Diátaxis quadrants in canonical reading order, each paired with the
// heading it maps to. `genre` values are the LOKF schema's own.
const DIATAXIS_SECTIONS: readonly (readonly [string, string])[] = [
  ["tutorial", "Tutorials"],
  ["how-to", "How-to guides"],
  ["reference", "Reference"],
  ["explanation", "Explanation"],
];

// Only a canonical Diátaxis genre earns a `#genre` tag; a non-canonical value is
// left untagged (the validator already warns on it) so a typo never mints a tag.
const DIATAXIS_GENRES = new Set(["tutorial", "how-to", "reference", "explanation"]);

function dedupeSort<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const it of items) {
    const k = key(it);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(it);
  }
  out.sort((a, b) => key(a).localeCompare(key(b)));
  return out;
}

/** The managed per-concept block (markers included): an optional Diátaxis
 *  `#genre` tag then a "Related" wikilink list. Null when the concept has
 *  neither a canonical genre nor a resolvable relation to project. */
export function buildConceptBlock(links: RelatedLink[], genre: string | null): string | null {
  const unique = dedupeSort(links, (l) => `${l.predicate}\u0000${l.linktext}`);
  const tag = genre && DIATAXIS_GENRES.has(genre) ? `#${genre}` : null;
  if (unique.length === 0 && !tag) return null;
  const middle: string[] = [];
  if (tag) middle.push(tag);
  if (unique.length > 0) {
    middle.push(`## Related\n\n${unique.map((l) => `- [[${l.linktext}]] (${l.predicate})`).join("\n")}`);
  }
  return `${RELATED_START}\n${middle.join("\n\n")}\n${RELATED_END}`;
}

/** The managed Diátaxis map block (markers included). Always lists all four
 *  quadrants so the gaps are visible; an empty one reads "_No concepts yet._". */
export function buildDiataxisBlock(entries: DiataxisEntry[]): string {
  const sections = DIATAXIS_SECTIONS.map(([genre, heading]) => {
    const here = dedupeSort(
      entries.filter((e) => e.genre === genre),
      (e) => e.linktext
    );
    const body = here.length === 0 ? "_No concepts yet._" : here.map((e) => `- [[${e.linktext}]]`).join("\n");
    return `## ${heading}\n\n${body}`;
  });
  return `${DIATAXIS_START}\n${sections.join("\n\n")}\n${DIATAXIS_END}`;
}

/** Replace a marker-delimited block in place, append it, or (when `block` is
 *  null) remove an existing one. Returns the new document, or null when nothing
 *  would change. Marker lookup is plain string search - no regex, so a stray
 *  bracket in a target name can never break it. */
function spliceBlock(doc: string, start: string, end: string, block: string | null): string | null {
  const s = doc.indexOf(start);
  if (s !== -1) {
    const e = doc.indexOf(end, s + start.length);
    if (e !== -1) {
      const endPos = e + end.length;
      if (block === null) {
        const before = doc.slice(0, s).replace(/\s+$/, "");
        const after = doc.slice(endPos).replace(/^\s+/, "");
        const joined = !before ? after : !after ? before : `${before}\n\n${after}`;
        return joined === doc ? null : joined;
      }
      const next = doc.slice(0, s) + block + doc.slice(endPos);
      return next === doc ? null : next;
    }
  }
  if (block === null) return null;
  const trimmed = doc.replace(/\s+$/, "");
  const next = trimmed ? `${trimmed}\n\n${block}\n` : `${block}\n`;
  return next === doc ? null : next;
}

/** Update a concept's managed block from its Diátaxis genre and typed relations.
 *  Returns the new document, or null when it already matches (idempotent). */
export function applyConceptBlock(doc: string, links: RelatedLink[], genre: string | null): string | null {
  return spliceBlock(doc, RELATED_START, RELATED_END, buildConceptBlock(links, genre));
}


/** What the map's frontmatter records about itself. The map is written into
 *  the bundle and is not a concept, so it carries no `type`: lokf and OKF 0.3
 *  read a Markdown file with no `type` as no concept and leave it out of the
 *  graph. It keeps a title, a description and `generated` provenance naming
 *  this plugin as the `<producer>/<version>` actor (OKF §7), so a curator can
 *  see at a glance that no person wrote it. */
export interface DiataxisHeader {
  /** OKF §7 producer actor, e.g. "ktl-registrar/1.5.0". */
  generatedBy: string;
  /** ISO-8601 timestamp of this (re)generation. */
  generatedAt: string;
}

const DIATAXIS_TITLE = "Diátaxis map";
const DIATAXIS_DESCRIPTION =
  "Map of Content that groups this bundle's concepts by Diátaxis genre. Generated by KTL Registrar from each concept's genre field; regenerate it rather than editing it by hand.";

/** The frontmatter block for a map this plugin creates. Plain scalars only, so
 *  no YAML quoting is needed except around the timestamp. */
export function diataxisFrontmatter(header: DiataxisHeader): string {
  const lines = [
    "---",
    `title: ${DIATAXIS_TITLE}`,
    `description: ${DIATAXIS_DESCRIPTION}`,
    "generated:",
    `  by: ${header.generatedBy}`,
    `  at: "${header.generatedAt}"`,
    "---",
    "",
  ];
  return lines.join("\n");
}

/** Take the keys of a concept out of a map whose frontmatter this plugin
 *  wrote (recognised by its own `ktl-registrar/` actor): the `type: Document`,
 *  the `id` that ends in `diataxis` and the `genre: reference` it once gave
 *  the map. A header a person wrote is never touched. Returns null when
 *  there is nothing to take out. */
export function dropConceptKeys(doc: string): string | null {
  const end = doc.indexOf("\n---", 4);
  if (!hasFrontmatter(doc) || end === -1) return null;
  const fm = doc.slice(0, end);
  if (!/^generated:\r?\n[ \t]+by:[ \t]*ktl-registrar\//m.test(fm)) return null;
  const next = fm.replace(/^(type:[ \t]*Document|id:[ \t]*\S*diataxis|genre:[ \t]*reference)[ \t]*\r?\n/gm, "");
  return next === fm ? null : next + doc.slice(end);
}

function hasFrontmatter(doc: string): boolean {
  return /^---\r?\n/.test(doc);
}

/** Refresh the `generated.at` stamp on a map whose frontmatter this plugin
 *  wrote (recognised by its own `ktl-registrar/` actor - a human-authored `generated`
 *  block is never touched). Returns null when there is nothing to
 *  refresh. */
export function refreshGeneratedAt(doc: string, at: string): string | null {
  const end = doc.indexOf("\n---", 4);
  if (!hasFrontmatter(doc) || end === -1) return null;
  const fm = doc.slice(0, end);
  const re = /^(generated:\r?\n[ \t]+by:[ \t]*ktl-registrar\/[^\r\n]*\r?\n[ \t]+at:[ \t]*)"?[^"\r\n]*"?[ \t]*$/m;
  if (!re.test(fm)) return null;
  const next = fm.replace(re, `$1"${at}"`) + doc.slice(end);
  return next === doc ? null : next;
}

/** Update a note's managed Diátaxis map block. Returns the new document, or null
 *  when it already matches. With a `header`, a map that has no frontmatter
 *  gains one, a map this plugin wrote as a `Document` loses the keys of a
 *  concept, and a changed block also refreshes the plugin-written
 *  `generated.at` stamp - never a human-written one. */
export function applyDiataxisBlock(doc: string, entries: DiataxisEntry[], header?: DiataxisHeader): string | null {
  const spliced = spliceBlock(doc, DIATAXIS_START, DIATAXIS_END, buildDiataxisBlock(entries));
  let out = spliced ?? doc;
  let changed = spliced !== null;
  if (header) {
    if (!hasFrontmatter(out)) {
      out = diataxisFrontmatter(header) + out;
      changed = true;
    } else {
      const plain = dropConceptKeys(out);
      if (plain !== null) {
        out = plain;
        changed = true;
      }
      if (changed) out = refreshGeneratedAt(out, header.generatedAt) ?? out;
    }
  }
  return changed ? out : null;
}

/** The full body of a freshly created Diátaxis map note - the record's
 *  frontmatter, a human-owned title, then the managed block, so a later re-run
 *  refreshes only the block (and the stamp). */
export function newDiataxisNote(entries: DiataxisEntry[], header: DiataxisHeader): string {
  return `${diataxisFrontmatter(header)}# ${DIATAXIS_TITLE}\n\n${buildDiataxisBlock(entries)}\n`;
}
