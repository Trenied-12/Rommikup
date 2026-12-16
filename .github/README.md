# Rommikup

Online-Zahlenlegespiel für genau zwei Spieler nach den Regeln von Rummikub, als statische Webseite mit Echtzeit-Synchronisation.

**[▶ Jetzt spielen](https://trenied-12.github.io/Rommikup/)** · HTML · CSS · JavaScript · Firebase · Juni bis September 2026 · mit Claude Code entwickelt

## Funktionen

- Vollständige Regel- und Prüflogik: Reihen, Gruppen, Joker, 30-Punkte-Erstauslage, Gewinn- und Nachziehregeln
- Echtzeit-Synchronisation zwischen beiden Spielern über Cloud Firestore
- Drag & Drop auf Desktop und Tablet
- Spiel erstellen, Code teilen, Gegner tritt bei

## Technik

Ohne Framework und ohne Build-Schritt: HTML5, CSS3 und JavaScript-Module. Spiellogik, Backend, Oberfläche, Darstellung, Drag & Drop und Regelprüfung sind in getrennten Modulen (`js/`). Firebase mit anonymer Anmeldung, der Zugriff wird über Firestore-Sicherheitsregeln geschützt.
