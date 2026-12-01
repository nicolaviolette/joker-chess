// Eröffnungs-Datenbank (Namen auf Deutsch) + Trainings-Repertoire
import { Chess, START_FEN } from './chess.js';

// [ECO, Name, Zugfolge (SAN), Kurz-Idee]
export const OPENINGS = [
  ['B00', 'Königsbauer-Eröffnung', 'e4', 'Weiß besetzt das Zentrum und öffnet Dame und Läufer.'],
  ['A40', 'Damenbauer-Eröffnung', 'd4', 'Solider Zentrumsbauer, der von der Dame gedeckt ist.'],
  ['A10', 'Englische Eröffnung', 'c4', 'Flankenangriff auf d5 – oft mit Fianchetto g3/Lg2.'],
  ['A04', 'Réti-Eröffnung', 'Nf3', 'Flexibel: Weiß legt sich noch nicht fest.'],
  ['A02', 'Bird-Eröffnung', 'f4', 'Kontrolle über e5, oft Stonewall-artige Aufbauten.'],
  ['A00', 'Larsen-Eröffnung', 'b3', 'Damenflanken-Fianchetto, Druck auf die lange Diagonale.'],
  ['C20', 'Offene Spiele', 'e4 e5', 'Symmetrisches Zentrum – schnelle Entwicklung zählt.'],
  ['C40', 'Königsspringer-Spiel', 'e4 e5 Nf3', 'Angriff auf e5 mit Tempo.'],
  ['C44', 'Königsspringer-Spiel: Nc6', 'e4 e5 Nf3 Nc6', 'Schwarz deckt e5 und entwickelt.'],
  ['C50', 'Italienische Partie', 'e4 e5 Nf3 Nc6 Bc4', 'Der Läufer zielt auf f7, den schwächsten Punkt von Schwarz.'],
  ['C50', 'Italienisch: Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5', 'Beide Läufer zielen auf die schwachen f-Bauern.'],
  ['C53', 'Italienisch: Hauptvariante c3', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3', 'Weiß bereitet d4 vor und will das Zentrum.'],
  ['C54', 'Italienisch: Giuoco Pianissimo', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3', 'Langsamer Aufbau: d3, O-O, Te1, a4, Sbd2-f1-g3.'],
  ['C54', 'Italienisch: Moller-Angriff-System', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4', 'Scharfer Zentrumsvorstoß.'],
  ['C51', 'Evans-Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'Bauernopfer für Tempo und Zentrum (c3 + d4).'],
  ['C55', 'Zweispringerspiel', 'e4 e5 Nf3 Nc6 Bc4 Nf6', 'Aktive Verteidigung: Schwarz greift e4 an.'],
  ['C57', 'Zweispringer: Sg5-Angriff', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 'Weiß attackiert f7 – Schwarz muss genau spielen (4…d5!).'],
  ['C57', 'Fegatello (Fried Liver)', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7', 'Springeropfer auf f7 – König wird ins Freie gejagt.'],
  ['C58', 'Zweispringer: Hauptvariante 5…Sa5', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5', 'Schwarz opfert einen Bauern für Entwicklung – die Theorie-Empfehlung.'],
  ['C55', 'Zweispringer: Modernes d3', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3', 'Ruhiger Aufbau, wie Giuoco Pianissimo.'],
  ['C50', 'Ungarische Verteidigung', 'e4 e5 Nf3 Nc6 Bc4 Be7', 'Passiv aber solide.'],
  ['C60', 'Spanische Partie', 'e4 e5 Nf3 Nc6 Bb5', 'Druck auf den Verteidiger von e5 – die Königin der Eröffnungen.'],
  ['C68', 'Spanisch: Abtauschvariante', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6', 'Weiß gibt das Läuferpaar für eine bessere Bauernstruktur.'],
  ['C70', 'Spanisch: Morphy-Verteidigung', 'e4 e5 Nf3 Nc6 Bb5 a6', 'Schwarz stellt den Läufer sofort zur Rede.'],
  ['C78', 'Spanisch: Morphy mit 4.La4', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4', 'Weiß hält die Fesselungsidee aufrecht.'],
  ['C84', 'Spanisch: Geschlossene Variante', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7', 'Klassisches Manövrierspiel – Te1, c3, h3, d4.'],
  ['C88', 'Spanisch: Geschlossen, 6.Te1 b5', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3', 'Hauptlinie – der Läufer zieht sich nach b3 zurück.'],
  ['C89', 'Spanisch: Marshall-Angriff', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5', 'Schwarz opfert e5 für einen Königsangriff.'],
  ['C80', 'Spanisch: Offene Variante', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4', 'Schwarz nimmt e4 – aktives Figurenspiel.'],
  ['C65', 'Spanisch: Berliner Verteidigung', 'e4 e5 Nf3 Nc6 Bb5 Nf6', 'Die Berliner Mauer – extrem solide.'],
  ['C67', 'Berliner Endspiel', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8', 'Früher Damentausch – Läuferpaar gegen bessere Struktur.'],
  ['C64', 'Spanisch: Klassische Verteidigung', 'e4 e5 Nf3 Nc6 Bb5 Bc5', 'Aktiver Läufer, zielt auf f2.'],
  ['C63', 'Spanisch: Schliemann-Gambit', 'e4 e5 Nf3 Nc6 Bb5 f5', 'Scharfes Gegengambit.'],
  ['C45', 'Schottische Partie', 'e4 e5 Nf3 Nc6 d4', 'Sofortige Öffnung des Zentrums.'],
  ['C45', 'Schottisch: Hauptvariante', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4', 'Weiß hat einen Raumvorteil im Zentrum.'],
  ['C44', 'Schottisches Gambit', 'e4 e5 Nf3 Nc6 d4 exd4 Bc4', 'Entwicklung statt Rücknahme des Bauern.'],
  ['C44', 'Ponziani-Eröffnung', 'e4 e5 Nf3 Nc6 c3', 'Weiß bereitet d4 vor.'],
  ['C46', 'Dreispringerspiel', 'e4 e5 Nf3 Nc6 Nc3', 'Solide Entwicklung.'],
  ['C47', 'Vierspringerspiel', 'e4 e5 Nf3 Nc6 Nc3 Nf6', 'Symmetrisch und klassisch.'],
  ['C48', 'Vierspringer: Spanische Variante', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5', 'Spanische Ideen im Vierspringerspiel.'],
  ['C47', 'Vierspringer: Schottische Variante', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4', 'Zentrum öffnen.'],
  ['C42', 'Russische Verteidigung (Petrow)', 'e4 e5 Nf3 Nf6', 'Schwarz greift sofort zurück an – sehr solide.'],
  ['C42', 'Petrow: Hauptvariante', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4', 'Erst d6, dann e4 nehmen! (Nicht sofort 3…Sxe4?)'],
  ['C42', 'Petrow: Damenfalle 3…Sxe4?', 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2', 'Nach 4.De2 droht die Fesselung auf der e-Linie.'],
  ['C41', 'Philidor-Verteidigung', 'e4 e5 Nf3 d6', 'Solide, aber etwas passiv.'],
  ['C40', 'Lettisches Gambit', 'e4 e5 Nf3 f5', 'Riskantes Gegengambit.'],
  ['C40', 'Elefanten-Gambit', 'e4 e5 Nf3 d5', 'Fragwürdiges Gegengambit.'],
  ['C23', 'Läuferspiel', 'e4 e5 Bc4', 'Flexibler Läuferzug.'],
  ['C25', 'Wiener Partie', 'e4 e5 Nc3', 'Bereitet f4 vor.'],
  ['C29', 'Wiener Gambit', 'e4 e5 Nc3 Nf6 f4', 'Angriff auf das Zentrum mit f4.'],
  ['C30', 'Königsgambit', 'e4 e5 f4', 'Romantisches Bauernopfer für die f-Linie.'],
  ['C33', 'Königsgambit angenommen', 'e4 e5 f4 exf4', 'Schwarz nimmt – Weiß spielt Sf3 und Lc4.'],
  ['C30', 'Königsgambit abgelehnt', 'e4 e5 f4 Bc5', 'Der Läufer verhindert die kurze Rochade.'],
  ['C21', 'Mittelgambit', 'e4 e5 d4 exd4 Qxd4', 'Frühe Dame – Schwarz gewinnt mit Sc6 Tempo.'],
  ['C21', 'Nordisches Gambit', 'e4 e5 d4 exd4 c3', 'Zwei Bauern für schnelle Entwicklung.'],
  ['C20', 'Schäfermatt-Versuch', 'e4 e5 Qh5', 'Frühe Dame – zielt auf f7. Verteidigung: Sc6, g6, Sf6.'],
  ['B20', 'Sizilianische Verteidigung', 'e4 c5', 'Asymmetrisch: Schwarz kämpft um d4 von der Flanke.'],
  ['B27', 'Sizilianisch: 2.Sf3', 'e4 c5 Nf3', 'Der Hauptweg – Weiß bereitet d4 vor.'],
  ['B50', 'Sizilianisch: 2…d6', 'e4 c5 Nf3 d6', 'Weg zu Najdorf, Drache, Scheveninger.'],
  ['B54', 'Offenes Sizilianisch', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4', 'Weiß hat Entwicklung, Schwarz die halboffene c-Linie.'],
  ['B90', 'Sizilianisch: Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Fischers und Kasparows Waffe: …a6 kontrolliert b5.'],
  ['B70', 'Sizilianisch: Drachenvariante', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Der Läufer auf g7 speit Feuer über die lange Diagonale.'],
  ['B76', 'Drache: Jugoslawischer Angriff', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3', 'Lange Rochade, h4-h5 – Wettlauf der Angriffe.'],
  ['B80', 'Sizilianisch: Scheveninger', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6', 'Kleines Zentrum d6/e6.'],
  ['B56', 'Sizilianisch: Klassisch', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6', 'Natürliche Entwicklung.'],
  ['B30', 'Sizilianisch: 2…Sc6', 'e4 c5 Nf3 Nc6', 'Flexibel.'],
  ['B30', 'Sizilianisch: Rossolimo', 'e4 c5 Nf3 Nc6 Bb5', 'Weiß vermeidet offenes Sizilianisch.'],
  ['B33', 'Sizilianisch: Sweschnikow', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', 'Schwarz akzeptiert ein Loch auf d5 für Aktivität.'],
  ['B40', 'Sizilianisch: 2…e6', 'e4 c5 Nf3 e6', 'Weg zu Taimanow, Kan, Paulsen.'],
  ['B44', 'Sizilianisch: Taimanow', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6', 'Flexibles System.'],
  ['B41', 'Sizilianisch: Kan (Paulsen)', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6', 'Igel-artige Flexibilität.'],
  ['B22', 'Sizilianisch: Alapin', 'e4 c5 c3', 'Weiß will ein klassisches Zentrum mit d4.'],
  ['B23', 'Sizilianisch: Geschlossen', 'e4 c5 Nc3', 'Ruhiger Aufbau mit g3, Lg2, f4.'],
  ['B21', 'Smith-Morra-Gambit', 'e4 c5 d4 cxd4 c3', 'Bauernopfer für schnelle Entwicklung.'],
  ['C00', 'Französische Verteidigung', 'e4 e6', 'Solide Kette – Schwarz kontert mit …d5 und …c5.'],
  ['C01', 'Französisch: Abtausch', 'e4 e6 d4 d5 exd5 exd5', 'Symmetrische Struktur.'],
  ['C02', 'Französisch: Vorstoßvariante', 'e4 e6 d4 d5 e5', 'Weiß gewinnt Raum – Schwarz greift die Bauernkette mit …c5 an der Basis an.'],
  ['C02', 'Französisch: Vorstoß, Hauptlinie', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6', 'Druck auf d4 und b2.'],
  ['C03', 'Französisch: Tarrasch', 'e4 e6 d4 d5 Nd2', 'Vermeidet die Fesselung …Lb4.'],
  ['C10', 'Französisch: 3.Sc3', 'e4 e6 d4 d5 Nc3', 'Hauptzug.'],
  ['C15', 'Französisch: Winawer', 'e4 e6 d4 d5 Nc3 Bb4', 'Scharf: Fesselung des Sc3.'],
  ['C11', 'Französisch: Klassisch', 'e4 e6 d4 d5 Nc3 Nf6', 'Klassischer Aufbau.'],
  ['C10', 'Französisch: Rubinstein', 'e4 e6 d4 d5 Nc3 dxe4', 'Schwarz gibt das Zentrum für Ruhe auf.'],
  ['B10', 'Caro-Kann-Verteidigung', 'e4 c6', 'Wie Französisch, aber der Damenläufer bleibt frei.'],
  ['B12', 'Caro-Kann: Vorstoßvariante', 'e4 c6 d4 d5 e5', 'Raum für Weiß; Schwarz entwickelt Lf5 vor e6.'],
  ['B12', 'Caro-Kann: Vorstoß, 3…Lf5', 'e4 c6 d4 d5 e5 Bf5', 'Der Läufer kommt vor die Bauernkette.'],
  ['B13', 'Caro-Kann: Abtausch', 'e4 c6 d4 d5 exd5 cxd5', 'Ruhige Struktur.'],
  ['B13', 'Caro-Kann: Panow-Angriff', 'e4 c6 d4 d5 exd5 cxd5 c4', 'Isolani-Strukturen möglich.'],
  ['B15', 'Caro-Kann: 3.Sc3', 'e4 c6 d4 d5 Nc3', 'Hauptlinie.'],
  ['B18', 'Caro-Kann: Klassisch', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', 'Der Läufer kommt mit Tempo raus.'],
  ['B19', 'Caro-Kann: Klassisch, 6.h4', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7', 'Weiß gewinnt Raum am Königsflügel.'],
  ['B17', 'Caro-Kann: Karpow-Variante', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7', 'Bereitet …Sgf6 vor.'],
  ['B11', 'Caro-Kann: Zwei Springer', 'e4 c6 Nc3 d5 Nf3', 'Flexibel.'],
  ['B01', 'Skandinavische Verteidigung', 'e4 d5', 'Sofortige Konfrontation im Zentrum.'],
  ['B01', 'Skandinavisch: 2…Dxd5', 'e4 d5 exd5 Qxd5', 'Dame früh im Spiel – Weiß gewinnt Tempo mit Sc3.'],
  ['B01', 'Skandinavisch: Hauptlinie 3…Da5', 'e4 d5 exd5 Qxd5 Nc3 Qa5', 'Die Dame steht auf a5 sicher.'],
  ['B01', 'Skandinavisch: 3…Dd6', 'e4 d5 exd5 Qxd5 Nc3 Qd6', 'Moderne Variante.'],
  ['B01', 'Skandinavisch: 2…Sf6', 'e4 d5 exd5 Nf6', 'Schwarz holt den Bauern mit dem Springer zurück.'],
  ['B07', 'Pirc-Verteidigung', 'e4 d6 d4 Nf6 Nc3 g6', 'Hypermodern: Zentrum erst zulassen, dann angreifen.'],
  ['B06', 'Moderne Verteidigung', 'e4 g6', 'Fianchetto zuerst.'],
  ['B02', 'Aljechin-Verteidigung', 'e4 Nf6', 'Lockt die weißen Bauern nach vorne.'],
  ['B00', 'Nimzowitsch-Verteidigung', 'e4 Nc6', 'Ungewöhnlich, aber spielbar.'],
  ['B00', 'Owen-Verteidigung', 'e4 b6', 'Fianchetto des Damenläufers.'],
  ['D00', 'Damenbauernspiel: 1…d5', 'd4 d5', 'Klassisch symmetrisch.'],
  ['D02', 'Londoner System', 'd4 d5 Bf4', 'Einfacher, solider Aufbau: Lf4, e3, Sf3, c3, Sbd2, Ld3.'],
  ['D02', 'Londoner System (mit Sf3)', 'd4 d5 Nf3 Nf6 Bf4', 'Der klassische London-Aufbau.'],
  ['A48', 'Londoner System gegen …Sf6', 'd4 Nf6 Bf4', 'London gegen indische Aufbauten.'],
  ['D00', 'Jobava-London', 'd4 d5 Nc3 Nf6 Bf4', 'Aggressive London-Version mit Sc3 und Sb5-Ideen.'],
  ['D05', 'Colle-System', 'd4 d5 Nf3 Nf6 e3 e6 Bd3', 'Ruhig, bereitet e4 vor.'],
  ['D06', 'Damengambit', 'd4 d5 c4', 'Weiß bietet einen Bauern an, um das Zentrum zu gewinnen.'],
  ['D20', 'Damengambit angenommen', 'd4 d5 c4 dxc4', 'Schwarz nimmt, gibt aber das Zentrum.'],
  ['D30', 'Damengambit abgelehnt', 'd4 d5 c4 e6', 'Klassisch und solide – hält d5.'],
  ['D35', 'Damengambit abgelehnt: 3.Sc3 Sf6', 'd4 d5 c4 e6 Nc3 Nf6', 'Hauptlinie.'],
  ['D53', 'Damengambit abgelehnt: 4.Lg5', 'd4 d5 c4 e6 Nc3 Nf6 Bg5', 'Fesselung des Sf6 – Druck auf d5.'],
  ['D58', 'Damengambit: Tartakower-Variante', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6', 'Schwarz fianchettiert den Problemläufer.'],
  ['D51', 'Damengambit: Elefantenfalle', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5', 'Achtung: 6.Sxd5?? Sxd5! 7.Lxd8 Lb4+ gewinnt eine Figur für Schwarz.'],
  ['D35', 'Damengambit: Abtauschvariante', 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5', 'Weiß plant Minoritätsangriff b4-b5.'],
  ['D10', 'Slawische Verteidigung', 'd4 d5 c4 c6', 'Hält d5 ohne den Läufer c8 einzusperren.'],
  ['D43', 'Halbslawisch', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6', 'Kombiniert Slawisch und Damengambit.'],
  ['D08', 'Albins Gegengambit', 'd4 d5 c4 e5', 'Scharfes Gegengambit – Achtung Lasker-Falle!'],
  ['D07', 'Tschigorin-Verteidigung', 'd4 d5 c4 Nc6', 'Figurenspiel statt Bauernstruktur.'],
  ['A45', 'Indische Verteidigungen', 'd4 Nf6', 'Schwarz kontrolliert e4 mit einer Figur.'],
  ['A45', 'Trompowsky-Angriff', 'd4 Nf6 Bg5', 'Weiß droht Lxf6 und Doppelbauern.'],
  ['E00', 'Indisch: 2.c4', 'd4 Nf6 c4', 'Hauptlinie.'],
  ['E20', 'Nimzoindische Verteidigung', 'd4 Nf6 c4 e6 Nc3 Bb4', 'Fesselt den Springer, kämpft um e4.'],
  ['E12', 'Damenindische Verteidigung', 'd4 Nf6 c4 e6 Nf3 b6', 'Fianchetto – Kontrolle über e4.'],
  ['E01', 'Katalanische Eröffnung', 'd4 Nf6 c4 e6 g3', 'Damengambit plus Fianchetto auf g2.'],
  ['E60', 'Königsindische Verteidigung', 'd4 Nf6 c4 g6', 'Schwarz überlässt das Zentrum und greift später an.'],
  ['E70', 'Königsindisch: Hauptaufbau', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'Klassischer KID-Aufbau.'],
  ['E97', 'Königsindisch: Klassisch', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5', 'Schwarz greift am Königsflügel an, Weiß am Damenflügel.'],
  ['E80', 'Königsindisch: Sämisch', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3', 'Weiß festigt e4 mit f3.'],
  ['D80', 'Grünfeld-Indische Verteidigung', 'd4 Nf6 c4 g6 Nc3 d5', 'Schwarz lässt ein weißes Zentrum zu und greift es mit Figuren an.'],
  ['A56', 'Benoni-Verteidigung', 'd4 Nf6 c4 c5', 'Unbalancierte Struktur.'],
  ['A57', 'Wolga-Gambit (Benkö)', 'd4 Nf6 c4 c5 d5 b5', 'Bauernopfer für Druck am Damenflügel.'],
  ['A51', 'Budapester Gambit', 'd4 Nf6 c4 e5', 'Überraschungsgambit.'],
  ['A80', 'Holländische Verteidigung', 'd4 f5', 'Kampf um e4 – aggressiv.'],
  ['A84', 'Holländisch: Stonewall', 'd4 f5 c4 Nf6 g3 e6 Bg2 d5 Nf3 c6', 'Bauernmauer c6-d5-e6-f5.'],
  ['A40', 'Englund-Gambit', 'd4 e5', 'Fragwürdiges Gambit mit Fallen.'],
  ['A43', 'Altbenoni', 'd4 c5', 'Schwarz fordert d4 heraus.'],
  ['A20', 'Englisch: 1…e5', 'c4 e5', 'Umgekehrtes Sizilianisch.'],
  ['A30', 'Englisch: Symmetrisch', 'c4 c5', 'Spiegelbild.'],
  ['A15', 'Englisch: 1…Sf6', 'c4 Nf6', 'Flexibel.'],
  ['A06', 'Réti: 1…d5', 'Nf3 d5', 'Klassische Antwort.'],
  ['A09', 'Réti-Eröffnung: 2.c4', 'Nf3 d5 c4', 'Echte Réti-Idee.'],
];

// Trainings-Repertoire: Linien zum Auswendiglernen mit Erklärungen je Halbzug-Index
export const REPERTOIRE = [
  { id: 'ita-w', side: 'w', group: 'Weiß gegen 1…e5', name: 'Italienisch: Giuoco Pianissimo',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 a4 Ba7 Nbd2',
    notes: { 0: 'Zentrum besetzen, Läufer und Dame öffnen.', 2: 'Entwickeln MIT Angriff auf e5.', 4: 'Läufer auf die Diagonale nach f7 – Schwarz\'s schwächster Punkt.', 6: 'c3 bereitet d4 vor und gibt dem Läufer ein Rückzugsfeld.', 8: 'd3: das ruhige Pianissimo – e4 sicher decken, kein Risiko.', 10: 'König in Sicherheit, Turm kommt ins Spiel.', 12: 'Te1 deckt e4 und unterstützt später d4.', 14: 'a4 verhindert …b5 und gewinnt Raum am Damenflügel.', 16: 'Klassisches Manöver: Sd2-f1-g3 bringt den Springer zum Königsflügel.' } },
  { id: 'ita-2kn', side: 'w', group: 'Weiß gegen 1…e5', name: 'Italienisch gegen Zweispringer (4.d3)',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3',
    notes: { 6: 'Gegen 3…Sf6 einfach e4 mit d3 decken. 4.Sg5 ist scharf – d3 ist leicht zu spielen.', 10: 'Turm hinter den e-Bauern.', 12: 'c3 und später d4 oder Sbd2-f1.' } },
  { id: 'alapin-w', side: 'w', group: 'Weiß gegen Sizilianisch', name: 'Alapin 2.c3 gegen 2…d5',
    moves: 'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6 Be2 Nc6 O-O',
    notes: { 2: 'Alapin: Weiß will mit d4 ein großes Zentrum – keine Theorie-Schlacht im offenen Sizilianer.', 6: 'Die schwarze Dame steht zentral, kann aber nicht mit Sc3 angegriffen werden (c3 ist besetzt). Also d4!', 10: 'Ruhige, gesunde Entwicklung.' } },
  { id: 'alapin-nf6', side: 'w', group: 'Weiß gegen Sizilianisch', name: 'Alapin 2.c3 gegen 2…Sf6',
    moves: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4',
    notes: { 4: 'Springer vertreiben – Raum gewinnen.', 8: 'Entwickeln, nicht sofort zurücknehmen.', 12: 'Lc4 setzt den Springer auf d5 unter Druck.' } },
  { id: 'french-adv', side: 'w', group: 'Weiß gegen Französisch/Caro', name: 'Französisch: Vorstoß',
    moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3',
    notes: { 4: 'Vorstoß: Raumgewinn, der Läufer c8 bleibt hinter e6 eingesperrt.', 6: 'c3 stützt die Basis d4 der Bauernkette.', 10: 'a3 bereitet b4 vor (Raum am Damenflügel) und verhindert …Lb4/…Sb4.' } },
  { id: 'caro-adv', side: 'w', group: 'Weiß gegen Französisch/Caro', name: 'Caro-Kann: Vorstoß (Short-System)',
    moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3',
    notes: { 4: 'Raum gewinnen.', 6: 'Ruhige Short-Variante: Sf3, Le2, O-O, c3 oder Le3.', 10: 'Le3 deckt d4 gegen …c5-Druck.' } },
  { id: 'scandi-w', side: 'w', group: 'Weiß gegen Französisch/Caro', name: 'Gegen Skandinavisch',
    moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2',
    notes: { 4: 'Entwicklung mit Tempo – die Dame muss weichen.', 10: 'Läufer aktiv, zielt auf f7.', 12: 'Ld2 entfesselt den Springer und droht Sd5-Tricks.' } },
  { id: 'london-w', side: 'w', group: 'Weiß mit 1.d4', name: 'Londoner System (Grundaufbau)',
    moves: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3',
    notes: { 2: 'Läufer VOR e3 rausbringen – sonst sperrst du ihn ein.', 4: 'Die Pyramide c3-d4-e3 ist das Fundament.', 12: 'Gegen …Ld6 nicht tauschen: Lg3 behält die Diagonale.', 14: 'Ld3 zielt auf h7 – oft folgt Se5, Df3, h4.' } },
  { id: 'e5-b', side: 'b', group: 'Schwarz gegen 1.e4', name: 'Gegen Italienisch: Giuoco Piano',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O a6 a4 Ba7',
    notes: { 1: 'Den Zentrumsanteil halten.', 3: 'e5 decken und entwickeln.', 5: 'Aktiver Läufer, zielt auf f2.', 7: 'Druck auf e4.', 9: 'Solide: e5 deckt d6.', 11: '…a6 gibt dem Läufer ein Rückzugsfeld (a7) – gegen d4-d5 oder b4-Ideen.', 13: 'Der Läufer auf a7 ist sicher und zielt weiter auf f2.' } },
  { id: 'e5-scotch', side: 'b', group: 'Schwarz gegen 1.e4', name: 'Gegen Schottisch',
    moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4 Ba6',
    notes: { 7: 'Druck auf e4 statt Läuferzug – modern und aktiv.', 9: 'Mit dem b-Bauern zurück: Zentrumsbauer d-Linie.', 11: 'Fesselung auf der e-Linie gegen den e5-Bauern.', 15: 'La6 fesselt den c4-Bauern gegen die Dame.' } },
  { id: 'e5-fried', side: 'b', group: 'Schwarz gegen 1.e4', name: 'Zweispringer: gegen 4.Sg5 (5…Sa5!)',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6',
    notes: { 7: 'Nur …d5! verteidigt f7 indirekt.', 9: 'NIEMALS 5…Sxd5? (Fegatello/Fried Liver). 5…Sa5 greift den Läufer an.', 11: 'Bauer zurückgeben, Entwicklung zählt.', 15: 'Springer vertreiben – Schwarz hat für den Bauern starke Initiative.' } },
  { id: 'caro-b', side: 'b', group: 'Schwarz gegen 1.e4', name: 'Caro-Kann: Klassisch',
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6',
    notes: { 1: 'Bereitet …d5 vor, ohne den Läufer c8 einzusperren.', 5: 'Abtausch im Zentrum, dann Läufer mit Tempo raus.', 7: 'Der Läufer kommt VOR e6 raus – das ist die Caro-Kann-Idee.', 11: 'h6 gibt dem Läufer ein Fluchtfeld auf h7.', 17: 'Abtausch des aktiven weißen Läufers.', 19: 'Solide Struktur – später …Sgf6, …Le7, …O-O oder lange Rochade.' } },
  { id: 'caro-adv-b', side: 'b', group: 'Schwarz gegen 1.e4', name: 'Caro-Kann: gegen Vorstoß',
    moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7 O-O Ne7',
    notes: { 5: 'Läufer raus, bevor e6 kommt.', 9: '…c5 greift die Basis der Kette an.', 13: 'Se7 – Springer nach c6 oder f5/g6, Läufer bleibt aktiv.' } },
  { id: 'qgd-b', side: 'b', group: 'Schwarz gegen 1.d4', name: 'Damengambit abgelehnt',
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6',
    notes: { 3: 'd5 halten – Schwarz bekommt ein solides Zentrum.', 7: 'Entfesselt den Sf6.', 9: 'König in Sicherheit.', 11: 'Fragen stellen: Tausch oder Rückzug?', 13: 'Tartakower: Läufer auf b7 – der Problemläufer wird aktiv.' } },
  { id: 'london-b', side: 'b', group: 'Schwarz gegen 1.d4', name: 'Gegen das Londoner System',
    moves: 'd4 d5 Bf4 c5 e3 Nc6 c3 Qb6 Qb3 c4 Qc2 Bf5',
    notes: { 3: 'Sofort …c5! – greift d4 an, bevor Weiß aufgebaut ist.', 7: 'Db6 zielt auf b2 – der Läufer f4 fehlt am Damenflügel.', 9: '…c4 vertreibt die Dame mit Raumgewinn.', 11: 'Läufertausch-Angebot – der weiße Ld3 kommt nicht mehr hin.' } },
  { id: 'trap-legal', side: 'w', group: 'Fallen', name: 'Seekadettenmatt (Légal)',
    moves: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#',
    notes: { 8: 'Scheinbares Damenopfer! Die Fesselung des Sf3 war nur eine Scheinfesselung.', 10: 'Schach – der König muss nach e7.', 12: 'Matt durch drei Leichtfiguren.' } },
  { id: 'trap-elephant', side: 'b', group: 'Fallen', name: 'Elefantenfalle (Damengambit)',
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+ Qd2 Bxd2+ Kxd2 Kxd8',
    notes: { 7: 'Scheinbar hängt d5 nach dem Abtausch…', 11: 'Schwarz gibt die Dame!', 13: 'Zwischenschach – das ist der Trick.', 17: 'Schwarz hat eine Figur mehr.' } },
  { id: 'trap-scholar', side: 'b', group: 'Fallen', name: 'Schäfermatt abwehren',
    moves: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Nd4',
    notes: { 3: 'e5 decken – die Dame greift e5 und f7 an.', 5: 'g6 vertreibt die Dame und verhindert Dxf7#.', 7: 'f7 decken und mit Tempo entwickeln.', 9: 'Sd4 greift die Dame und c2 an – Schwarz hat das angenehmere Spiel.' } },
  { id: 'trap-blackburne', side: 'w', group: 'Fallen', name: 'Blackburne-Schilling-Falle (nicht reinfallen!)',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxd4 exd4 c3',
    notes: { 6: 'Bei 3…Sd4 NICHT 4.Sxe5?? Dg5! – das ist die Falle. Einfach tauschen.', 8: 'c3 öffnet das Zentrum – Weiß steht angenehm.' } },
  { id: 'trap-lasker', side: 'b', group: 'Fallen', name: 'Lasker-Falle (Albin)',
    moves: 'd4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4 exf2+ Ke2 fxg1=N+',
    notes: { 5: 'Der Keil d4 stört die weiße Entwicklung.', 7: 'Schach mit Idee.', 9: 'Weiß übersieht die Gefahr…', 13: 'Unterverwandlung mit Schach! Schwarz gewinnt.' } },
];

// ----- Index nach Stellung (Transpositionen inklusive) -----
const byKey = new Map();      // key -> {eco, name, idea}
const children = new Map();   // key -> Map(san -> {name})
const lineKey = (fen) => fen.split(' ').slice(0, 4).join(' ');

function build() {
  for (const [eco, name, line, idea] of OPENINGS) {
    const c = new Chess();
    const sans = line.split(' ');
    for (let i = 0; i < sans.length; i++) {
      const k = c.key();
      const m = c.move(sans[i]);
      if (!m) { console.warn('Eröffnung ungültig', name, sans[i]); break; }
      if (!children.has(k)) children.set(k, new Map());
      const ch = children.get(k);
      const target = c.key();
      if (!ch.has(m.san)) ch.set(m.san, { key: target, uci: m.uci });
    }
    const k = c.key();
    const prev = byKey.get(k);
    if (!prev || prev.depth > sans.length) byKey.set(k, { eco, name, idea, depth: sans.length });
  }
}
build();

// Name der aktuellen Eröffnung anhand der Partiehistorie (tiefste bekannte Stellung)
export function identifyOpening(game) {
  const c = new Chess(game.startFen);
  let found = null, inBook = true, ply = 0, lastBookPly = 0;
  if (byKey.has(c.key())) found = byKey.get(c.key());
  for (const m of game.historyMoves) {
    c.move(m.uci); ply++;
    const k = c.key();
    if (byKey.has(k)) found = { ...byKey.get(k), ply };
    if (children.has(k) || byKey.has(k)) lastBookPly = ply; else inBook = false;
  }
  return { opening: found, inBook: inBook && (children.has(c.key()) || byKey.has(c.key())), lastBookPly };
}

// Theorie-Fortsetzungen aus der aktuellen Stellung
export function bookMoves(fen) {
  const k = lineKey(fen);
  const ch = children.get(k);
  if (!ch) return [];
  const out = [];
  for (const [san, { key, uci }] of ch) {
    out.push({ san, uci, name: nameForSubtree(key) });
  }
  return out;
}
function nameForSubtree(key, depth = 0) {
  if (byKey.has(key)) return byKey.get(key).name;
  if (depth > 6) return null;
  const ch = children.get(key); if (!ch) return null;
  for (const [, v] of ch) { const n = nameForSubtree(v.key, depth + 1); if (n) return n; }
  return null;
}
export function openingAt(fen) { return byKey.get(lineKey(fen)) || null; }
