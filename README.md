# Joker Chess – mit Professor Quak

Ein 3D-Schachspiel am Holztisch: gegen einen Frosch-Bot (Stockfish) oder online gegen Freunde – mit handgedrückter Schachuhr, einer Hilfe-Glocke und einem Coach, der erklärt, was auf dem Brett passiert.

## Online stellen (2 Minuten)

Die ganze App ist **eine Datei: `index.html`**.

**Am einfachsten – Netlify Drop (kostenlos):**
1. https://app.netlify.com/drop öffnen
2. Die Datei `index.html` (oder diesen ganzen Ordner) ins Fenster ziehen
3. Fertig – du bekommst einen Link wie `https://irgendwas.netlify.app`. Mit kostenlosem Konto bleibt die Seite dauerhaft online und du kannst den Namen ändern.

Alternativen: GitHub Pages, Cloudflare Pages, Vercel – überall einfach `index.html` hochladen.

**Online gegen Freunde:** Auf der gehosteten Seite „Spielen → Online gegen Freund → Spiel erstellen“. Den 5-stelligen Code oder den Link schicken. Die Verbindung läuft direkt zwischen euren Browsern (WebRTC über den kostenlosen PeerJS-Server). In sehr restriktiven Netzen (manche Firmen-/Schul-WLANs) kann die Direktverbindung blockiert sein – dann mobile Daten probieren.

> Hinweis: Als Claude-Artifact (claude.ai-Link) funktioniert alles außer dem Online-Modus – dort sind direkte Verbindungen gesperrt.

## Bedienung

| Taste | Funktion |
|---|---|
| Klick / Drag & Drop | Figuren ziehen |
| **Leertaste** | Schachuhr drücken (nach jedem Zug Pflicht, wenn die Uhr an ist) |
| **H** | Hilfe-Glocke (3 beste Stockfish-Züge als Pfeile) |
| **I** | Ungleichgewichte nach Silman für die aktuelle Stellung |
| **V** | Kameraansicht wechseln (Tisch / von oben / tief) |
| ← → | Durch Züge blättern (Analyse, Buch-Begleiter) |
| Maus ziehen / Rad | Kamera drehen / zoomen |

## Was drin ist

- **Professor Quak** in 7 Stärken (~400 bis volle Stockfish-Stärke), spielt Eröffnungstheorie, um dir echte Eröffnungen zu zeigen.
- **Coach-Kommentare** (Aus / Nur Fehler / Normal / Lehrer): Eröffnungsname + Theorie-Fortsetzungen, Gabeln, Fesselungen, Spieße, Abzüge, hängende Figuren, „Besser war…“ mit Begründung. Im Lehrer-Modus warnt er vor seinen eigenen Drohungen.
- **Gefahren-Radar**: zeigt deine ungedeckten, angegriffenen Figuren rot.
- **Schachuhr** mit getrennter Zeit für Weiß und Schwarz, Inkrement, muss von Hand gedrückt werden.
- **Hilfe-Glocke** mit festgelegter Anzahl pro Spieler.
- **Partieanalyse**: Genauigkeit, Bewertungskurve, die 3 größten Fehler mit Erklärung, Phasen-Auswertung, konkrete Trainingsempfehlung. Fehler landen automatisch im Fehler-Trainer.
- **Lernpfad**: das Buch als Karte in 5 Etappen (sortiert nach Elo-Wirkung). Professor Quak diagnostiziert in jeder Partie, *welches Wissen* dir fehlt (z.B. Gabeln, hängende Figuren, Entwicklung, offene Linien, Endspieltechnik) – die passende Station wird rot markiert und rückt als „Nächster Schritt“ nach vorne.
- **Buch-Modus**: 14 interaktive Lektionen als Begleitkurs zu Silman, *How to Reassess Your Chess* (3. Aufl.) – Notation, Endspiele, Ungleichgewichte, Leichtfiguren, Raum, Zentrum, Bauern, schwache Felder, Opfer, Entwicklung (Morphys Opernpartie), offene Linien, Pläne.
- **Buch-Begleiter**: Zugfolgen aus dem Buch eintippen (englisch oder deutsch) oder Diagramme mit dem Stellungseditor nachbauen, dann Zug für Zug ansehen, mit Stockfish analysieren oder gegen den Frosch weiterspielen.
- **Eröffnungs-Training** mit Spaced Repetition (20 Linien inkl. Fallen + eigene Linien).
- **Taktik-Training** (20 Muster), **Puzzle-Sprint**, **Endspiel-Drills** gegen Stockfish, **Koordinaten-Training**.
- **Trainingsplan** mit Elo-Schätzung und Tagesroutine.

Der Fortschritt wird im Browser gespeichert (pro Gerät/Browser).

## Ordner `source/`

Der lesbare Quellcode (ES-Module). `node build.mjs` baut daraus wieder die einzelne `index.html` in `dist/`.

Engine: Stockfish 10 (GPL) und three.js werden beim Laden von CDNs geholt. Fällt Stockfish aus, springt eine eingebaute Mini-Engine ein.
