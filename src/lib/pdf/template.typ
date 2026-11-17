// Owner: Stream E. Typst template for the PDF export (compiled in the browser by typst.ts).
// All content and resolved theme values come from /data.json (built in render.ts). User text is
// only ever passed as JSON strings, so it is never interpreted as Typst markup.
#let d = json("/data.json")
#let th = d.theme
#let pt(n) = n * 1pt

#set document(title: d.meta.title, author: d.meta.author)
#set text(
  font: th.font.body,
  size: pt(th.font.size),
  fill: rgb(th.colors.text),
  lang: d.meta.lang,
  region: d.meta.region,
  hyphenate: th.font.hyphenate,
  // line box = 1em, so leading reproduces the CSS line-height
  top-edge: 0.8em,
  bottom-edge: -0.2em,
  costs: (widow: 100%, orphan: 100%),
)
#set par(leading: (th.font.lineHeight - 1) * 1em, spacing: pt(th.paragraph.after))
#set list(
  marker: th.list.bullet,
  indent: 0pt,
  body-indent: pt(th.list.indent),
  spacing: pt(th.list.itemSpacing) + (th.font.lineHeight - 1) * 1em,
)
#show link: it => underline(text(fill: rgb(th.colors.primary), it))

#show heading.where(level: 1): it => {
  set text(font: th.font.heading, weight: th.font.headingWeight, size: pt(th.h1.size), fill: rgb(th.h1.color), hyphenate: false)
  set block(above: pt(th.h1.before), below: pt(th.h1.after))
  it
}
#show heading.where(level: 2): it => {
  set text(font: th.font.heading, weight: th.font.headingWeight, size: pt(th.h2.size), fill: rgb(th.h2.color), hyphenate: false)
  set block(above: pt(th.h2.before), below: pt(th.h2.after))
  it
}
#show heading.where(level: 3): it => {
  set text(font: th.font.heading, weight: th.font.headingWeight, size: pt(th.h3.size), fill: rgb(th.h3.color), hyphenate: false)
  set block(above: pt(th.h3.before), below: pt(th.h3.after))
  it
}

// ---------- DocModel → content ----------
#let inl(xs) = for x in xs {
  if x.t == "text" { x.v }
  else if x.t == "bold" { strong(inl(x.c)) }
  else if x.t == "italic" { emph(inl(x.c)) }
  else if x.t == "link" { link(x.href, inl(x.c)) }
  else if x.t == "gap" { highlight(fill: rgb(th.colors.gap), extent: 1pt, "[" + x.label + "]") }
}

#let blk(b) = {
  if b.t == "heading" {
    heading(level: b.level, {
      if "number" in b { b.number + h(0.5em) }
      inl(b.c)
    })
  } else if b.t == "p" { par(inl(b.c)) }
  else if b.t == "ul" { list(..b.items.map(it => for c in it.c { blk(c) })) }
}

#let segs(xs) = for s in xs {
  if s.t == "text" { s.v }
  else if s.t == "page" { counter(page).display() }
  else if s.t == "pages" { str(counter(page).final().first()) }
}

#let bar(parts, rule-above) = context {
  set text(size: 0.8em, fill: rgb(th.colors.muted), hyphenate: false)
  if rule-above { line(length: 100%, stroke: 0.5pt + rgb(th.colors.rule)); v(-0.4em) }
  grid(columns: (1fr, auto), align: (left, right), column-gutter: 1em, segs(parts.left), segs(parts.right))
  if not rule-above { v(-0.4em); line(length: 100%, stroke: 0.5pt + rgb(th.colors.rule)) }
}

#let muted(body) = text(fill: rgb(th.colors.muted), size: 0.9em, body)

#let title = heading(level: 1, outlined: false, inl(d.title))

#set page(
  paper: th.page.paper,
  margin: (top: pt(th.page.top), right: pt(th.page.right), bottom: pt(th.page.bottom), left: pt(th.page.left)),
  header: bar(d.header, false),
  footer: bar(d.footer, true),
)

// ---------- cover ----------
#if d.cover != none {
  let c = d.cover
  page(header: none, footer: none, {
    if c.logo != none {
      image(c.logo, height: 22mm, alt: c.logoAlt)
    }
    v(1fr)
    title
    v(1em)
    set text(size: 1.15em)
    if c.org != none { par(strong(c.org)) }
    if c.date != none { par(c.date) }
    if c.responsible != none { par(c.responsible) }
    v(2fr)
    muted(inl(d.disclaimer))
  })
} else {
  title
  muted(inl(d.disclaimer))
}

#if d.toc {
  outline(title: d.tocTitle, depth: 3)
}

// ---------- body ----------
#for b in d.body { blk(b) }

#if d.footerNote != none {
  v(1.5em)
  line(length: 30%, stroke: 0.5pt + rgb(th.colors.rule))
  muted(inl(d.footerNote))
}
