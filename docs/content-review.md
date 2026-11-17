# Inhalts-Review: content/de/ (ab Version 0.9.0)

Diese Liste ist für das Content-Team. Sie zeigt jede Stelle, an der der Text in
[`content/de/`](../content/de/) (bis 0.9.0: `content/de.yaml`) von der Quelle
([`docs/source/202611_Leitlinien_Generator.md`](source/202611_Leitlinien_Generator.md)) abweicht,
rechtlich geprüft werden sollte oder einen gesetzten Default braucht. Im YAML stehen dieselben
Stellen als Kommentar (`# fix:`, `# legal-review`, `# TODO default`).

Nach der Freigabe aller Punkte: `meta.version` auf `1.0.0` setzen und einen Eintrag in
`content/changelog.yaml` ergänzen.

## Globale Änderungen (nicht einzeln markiert)

| Was                  | Umsetzung                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Abkürzung            | „z.B.“ → „z. B.“ überall                                                                                                                                           |
| Anführungszeichen    | “…” → „…“                                                                                                                                                          |
| Gendern (G12)        | Alle `*innen`-Formen als Gender-Token. Binäre Form passt zum Kasus, Komposita umformuliert („Bewerber\*innen-Auswahl“ → „Auswahl von Bewerberinnen und Bewerbern“) |
| Platzhalter          | „[Name einfügen]“ → Name der Organisation, „[Rolle/Stelle]“ → zuständige Rolle/Stelle aus den Fragen vorab                                                         |
| Präambel-Stichpunkte | Fette Einleitung bleibt im Text und ist zugleich der Titel des Bausteins im Formular                                                                               |
| Quellen (G9)         | Linktitel bereinigt, in Gruppen sortiert, doppelter „Link zum Tool“ (Uni Bamberg) entfernt, IdeeQuadrat und Civic Data Lab aus dem Intro ergänzt                   |

## Wortlaut-Korrekturen (`# fix`)

| Stelle (`section.block[.variant]`)                    | Quelle                                                                                                                                   | Neu                                                                                                                                                                                 |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `praeambel` (Intro)                                   | „im folgenden“                                                                                                                           | „im Folgenden“                                                                                                                                                                      |
| `praeambel.umsicht`                                   | „… Würde von … Personen einschränkt.“                                                                                                    | „… eingeschränkt wird.“                                                                                                                                                             |
| `praeambel.transparenz`                               | „sowohl intern als öffentlich … transparent mit unserer Nutzung von KI-Tools transparent um“                                             | „sowohl intern als auch öffentlich … transparent mit unserer Nutzung von KI-Tools um“                                                                                               |
| `praeambel.grenzen`                                   | fett/unterstrichenes Komma (G11)                                                                                                         | normales Komma                                                                                                                                                                      |
| `governance.verantwortung`                            | „für die Nutzung mithilfe eines KI-Tools generierten Inhalts (z.B. …)“                                                                   | „für die Nutzung von Inhalten (z. B. Bild, Text oder Code), die mithilfe eines KI-Tools generiert wurden“                                                                           |
| `governance.hochrisiko`                               | fettes Komma (G11)                                                                                                                       | normales Komma                                                                                                                                                                      |
| `governance.agentisch.mit-freigabe` / `.keine`        | Einschub „– etwa … ansprechen,“ nicht geschlossen                                                                                        | „– etwa … ansprechen –,“                                                                                                                                                            |
| `datenschutz.sensible-daten`                          | „wie z.B. Gesundheitsdaten, …, Gewerkschaftszugehörigkeit)“ (Klammer fehlt)                                                              | „(z. B. Gesundheitsdaten, …, Gewerkschaftszugehörigkeit)“                                                                                                                           |
| `datenschutz.generalisieren`                          | „20-30 Jahre“                                                                                                                            | „20–30 Jahre“                                                                                                                                                                       |
| `datenschutz.loeschfristen`                           | „Für Daten, mit denen KI-Tools trainiert werden, legen wir vorab Löschfristen fest.“                                                     | „Wenn wir KI-Tools mit eigenen Daten trainieren (z. B. durch Fine-Tuning) oder eigene Wissensdatenbanken in KI-Tools hochladen, legen wir für diese Daten vorab Löschfristen fest.“ |
| `datenschutz.nachbilden`                              | „z.B. z.B. berühmte Fotos, Marken oder Texte nachzubilden“                                                                               | „z. B. berühmte Fotos, Marken oder Texte, nachzubilden“                                                                                                                             |
| `datenschutz.aufzeichnungen`                          | „Weiterarbeiten von **Foto-Protokollen, Aufzeichnungen** z.B. Team- oder Workshop-Mitschnitte. Wir teilen diese Betroffenen vorab mit …“ | „Weiterverarbeiten von **Foto-Protokollen und Aufzeichnungen** (z. B. Team- oder Workshop-Mitschnitten). Wir teilen dies den Betroffenen vorab mit …“                               |
| `datenschutz.ki-ergebnisse.bearbeitung` / `.hinweis`  | „sind urheberrechtlich nicht geschützt“                                                                                                  | „sind urheberrechtlich in der Regel nicht geschützt“ (siehe auch legal-review)                                                                                                      |
| `transparenz.kennzeichnung.immer` → `art-der-nutzung` | „Ko-Kreatives Arbeiten“                                                                                                                  | „ko-kreatives Arbeiten“                                                                                                                                                             |
| `transparenz.deepfakes.kennzeichnen`                  | „entsprechend des EU AI Acts“                                                                                                            | „entsprechend dem EU AI Act“                                                                                                                                                        |
| `transparenz.deepfakes.verzicht`                      | „Wir verzichten auf die Erstellung von DeepFakes (…) gemäß des EU AI Acts.“                                                              | „Wir erstellen keine DeepFakes (fotorealistische Bilder, Videos, Audios).“                                                                                                          |
| `transparenz.chatbots`                                | „zu Verfügung“, „proaktiv transparent“, abgebrochener Satz „… stattfindet. sondern kommunizieren …“, „(Artikel 50, Absatz 4 EU AI ACT)“  | „zur Verfügung“, „proaktiv und transparent“, zweiter Satz „Den Einsatz von KI kommunizieren wir entsprechend den rechtlichen Vorgaben (Artikel 50, Absatz 1 EU AI Act).“            |
| `bildung.austausch`                                   | „gemeinsames Lernen durch zum Thema KI-Tools“                                                                                            | „gemeinsames Lernen zum Thema KI-Tools“                                                                                                                                             |
| `ui.intro`                                            | „als PDF“                                                                                                                                | „als PDF oder Word-Dokument“ (G8)                                                                                                                                                   |

## Rechtliche Prüfung (`# legal-review`)

| Stelle                                                                                         | Frage                                                                                                                                          |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `datenschutz.ki-ergebnisse` (beide Varianten)                                                  | Ist „in der Regel nicht geschützt“ die richtige Aussage zur Schutzfähigkeit KI-generierter Inhalte nach deutschem Recht?                       |
| `transparenz.deepfakes`                                                                        | Deckt „kennzeichnen … (Artikel 50, Absatz 4)“ die Pflichten für Betreiber korrekt ab? Gilt Abs. 4 auch für Text?                               |
| `transparenz.chatbots`                                                                         | Art. 50 Abs. 1 EU AI Act (Anbieterpflicht bei Interaktion mit natürlichen Personen) richtig zitiert und auf gemeinnützige Betreiber anwendbar? |
| `datenschutz.fremde-rechte`, `datenschutz.nachbilden`, `datenschutz.vertrauliche-daten` (fest) | Urheberrecht-Bausteine sind als „rechtlich verpflichtend“ (`reason: legal`) markiert, Vertraulichkeit als „empfohlen“. Passt das?              |

## Gesetzte Defaults (`# TODO default`)

Die Quelle nennt bei diesen Auswahlen keinen Default. Gesetzt ist jeweils die erste Variante (G7).

| Block                            | Default                           | Alternativen                          |
| -------------------------------- | --------------------------------- | ------------------------------------- |
| `governance.agentisch`           | `mit-freigabe` (nur nach Klärung) | `keine`                               |
| `grundregeln.liste-optionen`     | `[empfohlen]`                     | `nur-liste`, `link` (mehrere möglich) |
| `grundregeln.weitere-tools`      | `impressum`                       | `erlaubnis`, `frei`                   |
| `datenschutz.ki-ergebnisse`      | `bearbeitung`                     | `hinweis`                             |
| `transparenz.kennzeichnung`      | `immer`                           | `veroeffentlichung`                   |
| `transparenz.kennzeichnung-form` | `eu-icons`                        | `eigene` (Freitext)                   |
| `transparenz.deepfakes`          | `kennzeichnen`                    | `verzicht`                            |

## Weitere Entscheidungen beim Port (bitte bestätigen)

| Stelle                                                | Entscheidung                                                                                                                                                                                  |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `datenschutz.allgemein`                               | Toggle mit **Default aus**, weil er der AVV-Regel widerspricht (`conflictsWith: [datenschutz.avv]`). Sind beide an, zeigt die Prüfseite einen Konflikt.                                       |
| `transparenz.kennzeichnung.immer` → `art-der-nutzung` | In der Quelle „optional“, daher Default aus.                                                                                                                                                  |
| `grundregeln.liste`                                   | Ohne Annotation in der Quelle; als fester, empfohlener Baustein umgesetzt.                                                                                                                    |
| `grundregeln.liste-optionen`                          | Ausgewählte Optionen werden zu einem Stichpunkt zusammengefasst (`join: inline`). Auswahl für „Erlaubt ist nur …“ um „für den dienstlichen Gebrauch und für die Nutzung im Ehrenamt“ ergänzt. |
| `grundregeln.weitere-tools`                           | Wird bei „Erlaubt ist nur die Nutzung dieser Tools“ ausgegraut statt ausgeblendet, mit Begründung.                                                                                            |
| `bildung.pflichtfortbildung`                          | Häufigkeit ist mit „einmal pro Jahr“ vorbelegt (in der Quelle als Platzhalter).                                                                                                               |
| `datenschutz.vertrauliche-daten`                      | Ergänzungsfeld steht direkt hinter „sensible Konversationen“; Eingaben müssen mit Komma beginnen.                                                                                             |
| `datenschutz.avv` → `beispiele`                       | Letzter Listenpunkt der Quelle („hier können weitere Beispiele … ergänzt werden“) ist das Feld „Eintrag hinzufügen“, kein Listeneintrag.                                                      |
| `meta.disclaimer`                                     | Neu formuliert (nicht in der Quelle).                                                                                                                                                         |
