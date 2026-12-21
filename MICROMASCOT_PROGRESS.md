# MicroMascot checkpoint

- Standalone repository: `MicroMascot/` next to `EngiScrolls/`. Planned GitHub identity: `Patternity/MicroMascot`. The authenticated repo lookup returned 404. Planned npm identity: `@patternity/micromascot@0.1.0`. Public registry lookup returned 404. npm authentication is absent, so scope ownership and publish permissions remain unverified. Keep both identities. No remote, release or production deploy is authorized.
- EngiScrolls baseline: `main`, existing functional wordmark robot in `src/AgentModeRobot.tsx`. Temporary visitors will use explicitly selected decorative spaces and be mounted only in Human Mode.
- Architecture: dependency-free SSR-safe ESM, DOM accessed at start/manual trigger, bounded episodic timers, clipped fixed-position per-event layers, Web Animations, cancellable behavior context, and explicit geometry resolvers.
- Next: build and browser-test the engine, validate the npm tarball, integrate its public API in EngiScrolls from the tarball, and locally validate an independent source-only integration EngiScroll.

## Engine and lab checkpoint
- Original engine, four habitat types, three generic behaviors, two SVG demo mascots, package/docs, and basic framework mounting examples are complete.
- Engine verification: 2 Node tests and 4 Chromium scenarios passed. Tests include weighted selection, a singleton timer, visibility, pointer proximity, cancellation, geometry changes, reduced motion and demo interaction/layout.
- No third-party mascot code or assets were reused. See the references in README.md.
- Next: pack 0.1.0, install the tarball in a clean consumer, then use the same local tarball in the signed EngiScrolls integration branch.

## Release candidate checkpoint
- npm scope ownership: the operator reported `npm org ls patternity` → `lexxxell - owner`. Local npm authentication and effective publishing permissions are not established in this session.
- Tightened clipped-habitat eligibility and balanced browser listener teardown. Re-ran 2 Node and 5 Chromium tests.
- Browser sample: one idle timeout, zero intervals, zero animation frames scheduled by the engine, zero overlays; 120 immediate mount/cleanup events without dimension changes.
- Local six screenshots and two recordings are kept under `review/`. Reinstall the repacked version in EngiScrolls before submission for review.

## Local acceptance complete
- Release source: `9267f75ca956ea018bcf593499a0fb322d0cbf72`. The packed release is byte-identical to the tarball in the signed EngiScrolls integration, `feature/micromascot` at `213dcfdc049c77cb90803dc9d4e9d67d4548fc96`. Clean consumer installation, ESM import, and TypeScript compilation passed.
- Verified final engine with 2 Node and 5 Chromium tests. EngiScrolls built from the lockfile, passed 29 Node and 18 Chromium tests against a local Pages-style build. Integration EngiScroll `1a953e38b1e48700fd8c0066bc76a4f8468f852b` passed the official package validator.
- `MICROMASCOT_REPORT.md` records exact commands, artifact hashes, measurements, recordings, and limitations. Previews use ports 4281 (standalone) and 4282 (EngiScrolls development control panel).
- Next action after approval: create the agreed remote and publish the verified package using an authenticated npm session, verify registry integrity, then prepare the versioned production dependency and the separately approved signed EngiScroll submission. No publication approvals were assumed.
