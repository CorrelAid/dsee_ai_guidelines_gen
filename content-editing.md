# Inhalte bearbeiten

Alle Texte der Leitlinie und die Auswahl-Logik stehen in YAML-Dateien unter `content/de/`. Ihr
braucht dafür keine Programmierkenntnisse: Datei auf GitHub öffnen, Stift-Symbol, ändern, Pull
Request anlegen. Die automatischen Prüfungen (CI) melden Fehler, bevor etwas live geht.

## Dateien

| Datei                                            | Inhalt                                                                        |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| `content/de/_meta.yaml`                          | Version, Titel, Hinweise, Basisinformationen (`variables`), Links, Startseite |
| `content/de/01-praeambel.yaml` … `07-ethik.yaml` | je ein Abschnitt; die Reihenfolge ergibt sich aus dem Dateinamen              |
| `content/changelog.yaml`                         | Änderungsliste, ein Eintrag pro Version                                       |

Ein Abschnitt hat `id`, `title`, optional `navTitle` (kurzer Name im Fortschrittsbalken), `intro`
(Text unter der Überschrift), `help` und entweder `blocks` oder `subsections` (jeweils mit `id`,
`title`, optional `intro`, und `blocks`).

**Ids** (`id: kein-zwang`) sind klein geschrieben mit Bindestrichen. Gespeicherte Einstellungen und
Bedingungen verweisen auf sie, deshalb: **Ids nicht umbenennen.** Wenn es doch sein muss, siehe
„Version“ unten.

In VS Code mit der YAML-Erweiterung gibt es Autovervollständigung und Fehlermarkierungen direkt im
Editor (die Schemas sind in `.vscode/settings.json` eingetragen).

## Zwei Arten von Bausteinen

**Textbaustein** – ein Punkt, den man an- oder abwählen kann:

```yaml
- id: kein-zwang
  label: Kein Zwang zur Nutzung # kurzer Titel im Formular
  text: '**Kein Zwang zur Nutzung:** Wir zwingen niemanden zum Einsatz von KI-Tools.'
```

- Standardmäßig ist er angewählt; `default: false` heißt „startet abgewählt“.
- `required: legal` (gesetzliche Pflicht) oder `required: recommended` (dringend empfohlen): immer
  enthalten, nicht abwählbar.
- `children:` enthält Bausteine, die nur gelten, solange dieser Baustein angewählt ist.
- `help:` erscheint im Formular unter „Warum ist das wichtig?“, nicht in der Leitlinie.

**Auswahlbaustein** – eine (`choose: one`) oder mehrere (`choose: many`) Varianten:

```yaml
- id: deepfakes
  label: DeepFakes
  choose: one
  default: kennzeichnen # ohne default: erste Option
  options:
    - id: kennzeichnen
      label: DeepFakes kennzeichnen
      text: >-
        Wir kennzeichnen entsprechend dem EU AI Act (Artikel 50, Absatz 4) DeepFakes
        (fotorealistische Bilder, Videos, Audios).
    - id: verzicht
      label: Keine DeepFakes erstellen
      text: Wir erstellen keine DeepFakes (fotorealistische Bilder, Videos, Audios).
```

- Bei `choose: many` ist `default` eine Liste: `default: [empfohlen]` (ohne `default`: nichts gewählt).
  Jede gewählte Option wird ein eigener Aufzählungspunkt.
- Optionaler Einleitungssatz `text:` am Baustein: Die gewählten Optionen erscheinen dann als
  Unterpunkte darunter.
- `allowCustom: <Beschriftung>` (nur `many`): Nutzende können eigene Einträge ergänzen.
- Optionen können `children:` haben; die gelten nur, solange die Option gewählt ist.

Beispiel aus `04-datenschutz.yaml` (Unterpunkte unter einem Textbaustein, mit eigenen Einträgen):

```yaml
children:
  - id: beispiele
    choose: many
    label: Beispiele für personenbezogene Daten
    allowCustom: Weiteres Beispiel, das zu eurer Organisation passt
    default: [namen, email, telefon, bank, fotos, aufnahmen, indirekt]
    options:
      - { id: namen, text: Namen und Adressen }
      - { id: email, text: E-Mail-Adressen }
```

## Texte, Platzhalter, Gendern

Texte können **fett** (`**…**`), _kursiv_ (`*…*`), Links (`[Text](https://…)`) und Listen
(`- …`) enthalten. Lange Texte schreibt man am besten mit `>-` über mehrere Zeilen.

**Platzhalter** stehen in eckigen Klammern, wie im Quelldokument:

| Schreibweise                                           | Bedeutung                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `[Name der Organisation]`, `[Rolle/Stelle]`, `[Datum]` | Antwort aus den Basisinformationen (`placeholder:` der Variable in `_meta.yaml`)     |
| `[Version]`                                            | Versionsnummer der Inhalte                                                           |
| `[Häufigkeit]` (jeder andere Name)                     | Eingabefeld im Baustein; der Name ist die Beschriftung und die Lücke im Entwurf      |
| `[+Weitere vertrauliche Daten (z. B. Spendenlisten)]`  | optionale Ergänzung („Ergänzen“), wird mit „, “ angehängt; höchstens einmal pro Text |
| `\[`                                                   | eine echte eckige Klammer                                                            |

Ein Eingabefeld ist normalerweise eine Textzeile. Andere Felder legt `fields:` am Baustein (oder an
der Option) fest, mit dem Namen aus der Klammer:

```yaml
text: Erlaubt ist nur die Nutzung dieser Tools [Geltungsbereich].
fields:
  Geltungsbereich: # Auswahlliste
    - für den dienstlichen Gebrauch
    - für die Nutzung im Ehrenamt
```

Weitere Formen: `Link zur Tool-Liste: url` (Link), `Eigene Regelung zur Kennzeichnung: long`
(mehrzeilig), `Geprüfte Tools: list` (Aufzählung, siehe unten),
`Häufigkeit: { default: einmal pro Jahr, example: einmal pro Jahr }` (vorausgefüllt / grauer
Beispieltext).

**Aufzählung (`list`):** eine Liste einzelner Einträge, wie die eigenen Einträge einer Liste
(`allowCustom`): Jeder Eintrag steht in einer eigenen Zeile mit Textfeld und ✕ zum Entfernen,
darunter ein Feld mit der Feldbezeichnung als Beschriftung und „Hinzufügen“ (Enter fügt auch
hinzu; mehrere eingefügte Zeilen werden mehrere Einträge). Im Dokument werden die Einträge mit
„, “ verbunden: aus „Tool A“ und „Tool B“ wird „Tool A, Tool B“. Leere Einträge fallen weg,
Kommas innerhalb eines Eintrags bleiben stehen. Solange die Liste leer ist, gilt sie als Lücke.
Als Platzhalter im Feld „Hinzufügen“ steht die erste Zeile des Beispieltexts; weitere Zeilen
(`\n` in doppelten Anführungszeichen ist ein Zeilenumbruch) werden nicht angezeigt:

```yaml
fields:
  Geprüfte Tools:
    type: list
    example: "Tool A (für Texte)\nTool B (für Übersetzungen)"
```

Ein „z. B.“ gehört nicht in den Beispieltext einer Aufzählung: Er sieht wie ein Eintrag aus. Der
Beispieltext ist ohnehin kursiv und grau, also als Beispiel erkennbar.

Achtung: Ein Text, der mit `[` beginnt, muss in Anführungszeichen stehen:
`text: '[Eigene Regelung zur Kennzeichnung]'`.

**Gendern:** `{Partner*innen|Partnerinnen und Partnern}` – zuerst die Sternchen-Form, dann die
binäre Form. Die Doppelpunkt-Form wird automatisch erzeugt. Ein `*innen` ohne geschweifte Klammern
meldet die Prüfung als Fehler.

## Bedingungen

Ein Baustein kann von anderen abhängen. Verweise haben die Form `abschnitt.baustein` oder
`abschnitt.baustein.option`. Ist die Bedingung nicht erfüllt, wird der Baustein im Formular
ausgegraut, mit automatischer Begründung, und erscheint nicht in der Leitlinie.

Beispiel (ausgedacht; der aktuelle Inhalt braucht keine Bedingung):

```yaml
- id: fortbildung-nachweis
  label: Nachweis der Fortbildung
  text: Die Teilnahme an der Fortbildung wird dokumentiert.
  onlyIf: bildung.pflichtfortbildung
```

- `onlyIf: <Verweis>` oder `onlyIf: [A, B]` – nur relevant, wenn alles davon gewählt ist
  („Nur relevant, wenn „…“ gewählt ist.“).
- `hiddenIf: <Verweis>` oder `hiddenIf: [A, B]` – nicht relevant, sobald eines davon gewählt ist
  („Nicht relevant, weil „…“ gewählt ist.“).
- Für alles andere: `when:` mit [JSON Logic](https://jsonlogic.com). `{ var: … }` ist ein Verweis
  (wahr, wenn gewählt) oder eine Variable aus den Basisinformationen:

```yaml
when:
  and:
    - { var: transparenz.kennzeichnung.immer }
    - { '==': [{ var: genderStyle }, binary] }
```

Ein Baustein in einem abgewählten oder ausgegrauten Baustein zählt als „nicht gewählt“.

`conflictsWith: [datenschutz.avv]` zeigt eine Warnung, wenn beide Bausteine gewählt sind.

## Prüfen

Lokal (Node 22 und pnpm installiert):

```sh
pnpm install
pnpm check:content   # prüft content/de/ und theme/theme.yaml
pnpm dev             # Vorschau im Browser
```

Bei jedem Pull Request prüft die CI dasselbe und zusätzlich: Formatierung (`pnpm lint`; lokal
reparieren mit `pnpm format`), Tests, Build und ob Ids entfernt wurden (`pnpm check:version`).

Fehlermeldungen nennen Datei und Stelle, z. B.:

```text
content/de is invalid:
  - 03-grundregeln.yaml: grundregeln.weitere-tools.hiddenIf: unknown ref "grundregeln.nur-list" (expected "section.block" or "section.block.option")
  - 03-grundregeln.yaml: subsections[tools].blocks[link].text: must be text (a text that starts with "[" must be in quotes or use ">-")
```

Gelesen: in `03-grundregeln.yaml`, Baustein `weitere-tools`, Feld `hiddenIf` verweist auf eine Id,
die es nicht gibt (Tippfehler `nur-list`). Die zweite Meldung: ein Text beginnt mit `[` und steht
nicht in Anführungszeichen.

## Version und Änderungsliste

- Jede inhaltliche Änderung: `meta.version` in `_meta.yaml` erhöhen (Wortlaut: `0.10.0` →
  `0.10.1`, neue oder entfernte Bausteine: `0.10.0` → `0.11.0`) und einen Eintrag in
  `content/changelog.yaml` schreiben.
- Die Änderungsliste steht neueste Version zuerst; der oberste Eintrag muss zu `meta.version`
  passen. Wer Einstellungen aus einer älteren Version lädt, sieht alle neueren Einträge in einem
  Dialog (mit Link zu den betroffenen Schritten):

```yaml
- version: 0.11.0 # x.y.z, absteigend sortiert
  date: 2026-12-01 # JJJJ-MM-TT
  sections: [grundregeln] # optional: Abschnitts-Ids (oder setup), werden als Links angezeigt
  changes: # kurze Sätze, aus Sicht der Nutzer*innen
    - Neuer Baustein „…“ in „Grundregeln“; bitte die Auswahl prüfen.
```

`pnpm check:content` meldet ungültige Einträge, unbekannte Abschnitts-Ids, falsche Reihenfolge
und einen obersten Eintrag, der nicht zu `meta.version` passt.

- Id umbenannt: alte → neue Id in `_meta.yaml` unter `meta.migrations.renamed` eintragen, damit
  gespeicherte Einstellungen weiter passen:

```yaml
meta:
  migrations:
    renamed:
      praeambel.zwang: praeambel.kein-zwang
```

## Offene Inhaltsfragen

Offene Punkte zum Inhalt stehen als GitHub-Issues mit dem Label
[`content-review`](https://github.com/CorrelAid/dsee_ai_guidelines_gen/issues?q=is%3Aissue+label%3Acontent-review),
Übersicht in [#8](https://github.com/CorrelAid/dsee_ai_guidelines_gen/issues/8). Kommentare im YAML markieren die betroffenen Stellen und bleiben direkt über dem
Baustein stehen, bis der Punkt entschieden ist:

- `# fix: …` – Wortlaut gegenüber der Quelle korrigiert ([#17](https://github.com/CorrelAid/dsee_ai_guidelines_gen/issues/17))
- `# TODO default` – die Quelle nennt keinen Default, gesetzt ist die erste Variante ([#16](https://github.com/CorrelAid/dsee_ai_guidelines_gen/issues/16))
