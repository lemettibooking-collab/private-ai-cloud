# Independent source allocation advice v2: finite historical fixture correction

Reviewer `/root/rm01_source_security`; read-only repository review. Preserve v1.

The two workflow/self fixture recommendation in v1 is incomplete for this correction. Five corrective test inputs are also pinned by the old Epic implementation map. The two canonical document changes are pinned by the older documentation map. This addendum corrects advice only; no tests, helpers, descriptors or manifests were edited by the reviewer.

A finite inert baseline-inputs JSON is acceptable. Bind its exact whole-file SHA-256 literally, validate per-record data/digests and restrict the union to these exact ten baseline paths at d15e4873d39f4bcc8855c795ebc2b58e7425f99e:

- tests/deployment-foundation.test.mts
- tests/deployment-migrations.test.mts
- tests/pg/deployment-migrations.test.mts
- tests/pg/executor-provider-constraint.test.mts
- tests/pg/executor-provider-identity.test.mts
- .github/workflows/pac-owner-ui.yml
- tests/epic-foundation-source-allocation.test.mts
- tests/roadmap-documentation-source.test.mts
- docs/README.md
- docs/ROADMAP.md

The Epic historical reader needs the first eight inputs. The documentation historical reader needs only the last two new overrides; its existing older workflow/self fixtures retain priority. Preserve every existing assertion. No generic prefix, arbitrary baseline fallback or dynamic fetching at test time.

The new source allocation and new tests must read actual current bytes for every corrective overlay, projected canonical doc, modified historical suite, workflow, helper and inert fixture. Independently mutate each to demonstrate that redirecting historical inputs creates no current source validation gap. The complete reviewed manifest and externally frozen copy must bind all remaining leaf bytes/modes as before. Historical helpers, descriptors, manifests and prior evidence remain immutable.

CI-SOURCE-01 remains publication-blocking until correction-only projected canonical registration is independently reviewed. A changed corrective SQL/source manifest also requires fresh exact hashes and source review. No repository source changed by this reviewer.
