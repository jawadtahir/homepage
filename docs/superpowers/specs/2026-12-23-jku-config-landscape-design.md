# JKU talk, scene 4: one tuning landscape

Date: 2026-12-23. Status: approved by the owner and built, 2026-12-23. Summarised in the scene 4
section of `2026-12-21-jku-talk-design.md`.

## Intent

Scene 4 is the one scene that speaks directly to Rabiser's group, and it is the most static: the owner
reads aloud what the screen already says, and the right side is empty. The scene should instead show the
problem (configuration), the lab's solution and the owner's proposal as one continuous picture.

## Goals

- One figure stays on screen for all five beats and changes with the story.
- The lab's method is shown moving, and faithfully to their paper.
- 4.5 reads as "a second goal for the same search", and leads to the owner's spoken line about exploring
  it together.

## Anti-goals

- Misstating the lab's results to the lab.
- Suggesting that their best configuration is fragile. They did not measure that, and neither did we.
- Invented numbers. The map is labelled "illustration, not measured data".

## Constraints

- The call is on 2026-12-23 or 2026-12-24. Every build step leaves a working scene.
- The beats keep their ids (4.1–4.5), so hashes and the presenter's rhythm do not change.
- Works at 1920×1080 and 1280×720; jumps and reloads show each beat's end state.
- Paraphrased, no quote marks; spoken lines stay off screen (unchanged rules).

## Approaches

- **A. Tuning landscape (picked by the owner).** Sliders and a throughput map through all beats. Most work;
  shows both the lab's method and the owner's idea.
- **B. Control panel.** Sliders drive two gauges. Simpler, but hides the lab's method.
- **C. Polish only.** Same content, better layout. Safest, but still text the owner reads aloud.

## Facts from the lab's paper (arXiv 2603.04027)

- Nine parameters. The benchmark is ShuffleBench; the objective is average throughput.
- Latin Hypercube Sampling: 30 samples, 18 stopped early. The best was about 15 % over default.
- Simulated annealing started from six configurations and reached about 23 % over default.
- Hill climbing gave no noticeable gain beyond the benchmark's natural variability.
- The discussion says latency and fault tolerance also matter in realistic scenarios. For fault-tolerance
  experiments, which it calls comparatively complex, it cites the owner's PGVal paper (Tahir et al., 2024).
- The future work names multi-objective optimisation, with throughput and latency as the example.

## The beats

The left column holds the text and sliders; the right holds the map: brighter means higher throughput.

- **4.1** The question (existing text). The map's frame draws, dark and unexplored.
- **4.2** The answer (existing text). Five sliders appear. As they move, a dot moves across the map and
  lights the ground around it. Then the workload changes and the peak moves, so the dot is no longer on it.
- **4.3** "You told me your students were already working on it." A few sample points land on the map.
- **4.4** The paper's venue, topic and authors replace the conversation. The search plays on the map: 30
  samples scatter and 18 go out ("stopped early"); annealing paths hop from six of them, sometimes
  downhill, and one reaches the best point; "up to +23 % throughput over default" lands there. Hill climbing
  is a small wiggle around that point, labelled "fine-tuning".
- **4.5** "Config 2.0: tune for failures, too" (Middleware Doctoral Symposium '21). A crash strikes and a
  second layer, failure cost, slides over the map. A purple agent runs observe → configure → reward and
  moves to a point that is good on both layers. One trade-off is spelled out: snapshot interval, short
  recovery vs fewer writes. The bare "RocksDB" and "disk" bullets go.

Suggested spoken bridge into 4.5: "Your paper says fault tolerance matters too, and that those experiments
are hard. That is where my work comes in."

## Smaller changes

- Heading on 4.1–4.3 becomes "Which setting is best?", so it no longer repeats the slide header.
- Purple (GenAI / ML) is used for the agent, so the lit thread has a match on the slide.
- `num.stream.threads` and `processing.guarantee` are replaced by `linger.ms` and `batch.size`, so all five
  sliders are among the paper's nine parameters. `cache.max.bytes.buffering` stays: the paper uses that name.

## Build order

1. Layout, map and 4.1–4.3. 4.4 and 4.5 keep today's cards.
2. 4.4, the search.
3. 4.5, the failure layer and the agent.

If time runs out, stop after any step.

## Validation

For each step, a Playwright test first (seen failing), then the change: the map is visible on every beat;
30 samples with 18 stopped; the "+23 %" text; the agent's three stations; the end state after a jump. Then
the full suite, and screenshots of all five beats at 1920×1080 and 1280×720.

## Left to the builder

The map's drawing (contours or cells), exact timing and easing, and the positions of the points.
