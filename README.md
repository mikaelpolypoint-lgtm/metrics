# Metrics Dashboard

Interactive browser-based dashboard to capture and review monthly controlling metrics for the Product Development (PDEV) organisation.

## Teams & Sprints

- Teams: Neon, H1, Tungsten, Zn2C, and the aggregated **PDEV Overall**
- Naming convention: `YY.PI-SX`
  - Example `25.2-S2` = PI 2 of 2025, Sprint 2
  - Sprint 6 is always the IP sprint and is labelled `S6 (IP)` in the UI

## Metric Topics

| Topic | Fields |
| --- | --- |
| **Project Management** | Program Prediction %, OKR Fortschritt %, Epic Burndown %, SP Acceptance % |
| **Capacity** | Capacity Allocation in CHF for Development, Maintenance, Manage, Absences (auto-summed), Epic Allocation (CHF + % vs plan), Capa Accuracy % |
| **Quality** | DDR (Defect Detection Ratio), Cycle Time (Bugs / Collaborations), Open Bugs + Open Collaborations grouped by hierarchy |

Every field can be captured per team, per sprint. The **PDEV Overall** tab aggregates the four teams for a read-only consolidated view.

## Tech Stack

- No backend required — data persists in `localStorage`
- Plain HTML/CSS/JavaScript (no build tooling)
- Responsive layout with CSS Grid/Flexbox

## Local Development

```bash
cd /Users/mika/Cursor/metrics
# open index.html with Live Server or any static server
python3 -m http.server 4173
```

Then visit http://localhost:4173 in your browser. Changes are saved automatically per input.

## Roadmap

- Upload/download snapshots as JSON or CSV
- Authentication + shared storage
- Trend visualisations per PI

PRs welcome! (Create a repository named `metrics` in your GitHub account and push this project.) 

