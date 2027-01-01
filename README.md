# Perchance AI Character Chat — Repo

Strukturiertes Monorepo für Custom-Code-Scripts, Personas, Lorebooks und Entwicklungsregeln für **Perchance AI Character Chat**.

## Struktur
```text
.claude/rules/       # Kompakte Regeln (Perchance-API, CWM-Konventionen, Lorebook-Format)
scripts/cwm/         # Perchance Character & World Manager (v7.5.0)
  src/               # 19 Single-Concern-Module
  dist/cwm.js        # Fertige Single-JS-Datei für Perchance
  build.js           # Zero-dependency Build + Syntax-Check
personas/_template/  # Vorlage für neue Charaktere (character.md + lorebook.txt)
templates/script/    # Starter-Vorlage für weitere Perchance-Scripts
```

## Nutzung
- **CWM bauen:** `node scripts/cwm/build.js` → erzeugt `scripts/cwm/dist/cwm.js`
- **Neue Persona anlegen:** `cp -r personas/_template personas/<name>`
- **Neues Script anlegen:** `cp -r templates/script scripts/<name>`
