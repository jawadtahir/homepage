# JKU talk, scene 5: Challenger as one platform, pains that break and get fixed

Date: 2026-12-23. Status: approved by the owner, 2026-12-23.
Changes beats 5.2–5.4 of `2026-12-21-jku-talk-design.md`; that document's scene 5 is updated with the build.

**Revised later the same day at the owner's request** (the beats below are the first version): the API run is its
own beat, 5.2b, after the setup on 5.2a (ssh, install, deploy), so the pains are 5.2c–5.2f and play faster; the
wording is "fixed resources" and "VMs cap the number of participants"; on 5.3 a finished solution leaves the cluster
to make room; 5.3 is three presses, one part each (5.3a–5.3c). The current beats are in `2026-12-21-jku-talk-design.md`.

## Intent

The audience should see that Challenger is the whole platform (API, storage and the infrastructure the
solutions run on), that the organisers create the VMs, what was wrong with it, and that Challenger 2.0
solved exactly those problems.

## Goals

- Challenger is a frame around its parts, never a box beside them.
- Solutions run inside the infrastructure and talk to the API only; the API writes to storage.
- Each pain is a visible failure of its own part, at the presenter's pace.
- Every pain has a matching fix in the same place.

## Non-goals and anti-goals

- 5.1, 5.5 and 5.6 stay as they are.
- No new numbers. "> 50 %", 50 GB and five VMs are already on the slide and come from the paper.
- Nothing may suggest that participants bring or create the VMs, or that the VMs differed.
- No call or token crosses a label.

## Approaches

- **A. Break, then fix in place (owner's pick).** Clearest problem → solution; three more presses.
- B. One team's journey, replayed on 2.0. Most story-like, but the cap on teams is hard to show.
- C. Before / after split screen. Easy to compare, but everything is half size.

## Layout (5.2a–5.4)

One frame labelled "Challenger" ("Challenger 2.0" from 5.3). Top row: API (left), storage (right), joined
by a wire. Below, full width: the infrastructure, joined to the API by a wire. The parts are large
enough for their pains to play inside or at their edge. Each has room for its tag.

## Beats

| Beat | What happens |
|---|---|
| 5.2a | Heading "Challenger". The frame draws, then API (gRPC), PostgreSQL and "our infrastructure: one VM per team". The infrastructure creates the VMs one by one; each team's solution then moves into its VM. One benchmark run plays: create, start, next-batch ⇄ batch and result three times, end. Calls ride between a VM and the API; each result goes on to storage as a row. |
| 5.2b | API: ten developers arrive from outside the frame; six bounce off gRPC and leave. Tag "> 50 % don't know gRPC". |
| 5.2c | Storage: this year's record has a field the table has no column for, and it jams; migration scripts pile up. Tag "schema changes yearly". |
| 5.2d | Infrastructure: five VMs, each with its own OS, fill the 50 GB; the next team's VM does not fit and bounces off; setup steps tick by hand and one stalls. Tags "VMs cap the teams", "manual setup". |
| 5.2e | An empty dashed socket on the infrastructure: "fault tolerance, never tested". |
| 5.3 | One press, about 9 s, part by part. REST replaces gRPC and all ten developers get in. MongoDB replaces PostgreSQL and takes the record with the new field; the scripts go. "our infrastructure: containers on Kubernetes" replaces the VMs: the job YAML slides in, containers deploy themselves, and the waiting teams get in. As each part is fixed, its red tag turns into a green one. The socket stays red. |
| 5.4 | Chaos Mesh plugs into the socket, which turns green, and strikes the running containers. |

On 5.2b–5.2e the part in focus is bright and the others dim; earlier tags stay.

Green tags: "any HTTP client works", "no migrations", "more teams fit", "deployed from a YAML",
"fault tolerance, tested".

## Constraints

- GSAP beat timelines with real movement, as in the other scenes.
- Back, jumps and reloads show each beat's end state.
- Fits at 1920×1080 and 1280×720, with all text in `src/data/jku.yaml`.

## Validation

Playwright tests in `tests/jku.spec.ts`, written first: headings; parts inside the frame; no "own VMs"
wording; calls run between VM and API; one pain per beat, others dimmed; every red tag has its green one
on 5.3 except fault tolerance, which turns on 5.4; end states on reload and back; no overlaps at both
sizes. Then the full suite, and screenshots of every changed beat.

## Left to the builder

Exact sizes, easing and durations; SVG details; how the content type in `src/lib/talk.ts` is shaped.

## Calls made (owner may override)

- The ten figures at the API are developers arriving from outside, because the paper's figure is about
  people who don't know gRPC; the five VMs hold solutions.
- "Manual setup" is shown as work inside a VM that the organisers had already created.
- The fault-tolerance pain is fixed on 5.4, not 5.3, because that beat is the fault-injection service.
