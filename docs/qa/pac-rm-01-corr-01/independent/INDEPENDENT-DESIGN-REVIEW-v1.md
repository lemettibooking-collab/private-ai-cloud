# Independent corrective design review v1

Verdict: **FAIL — DESIGN ONLY**. Reviewer: `/root/rm01_corr_design_review`, independent of candidate author. Baseline `d15e4873d39f4bcc8855c795ebc2b58e7425f99e`. Exact manifest SHA-256: `7cb442a14207e4d50fbf6dc997f75a04421f4e8c8a9ed2ba5eda7d1163b4b1e0`. All five candidate files were independently rehashed and matched.

**CORR-DESIGN-01 / MEDIUM / OPEN.** Migration validation rejects contradictory claims assigning one scoped Run to different tasks, while future paired INSERT checks do not explicitly maintain that invariant against retained audit-only ownership. Static counterexample: retained valid audit names taskA/RunR but its link is absent; new current link and new matching audit name taskB/RunR. Current uniqueness and local exact-pair proof can both hold while history contradicts the upgrade policy. This is a static design finding, not an executed correction exploit or a claim that taskA regains pre-work eligibility after the corrected audit predicate.

Required correction: reject new attachments conflicting with any retained workspace/Run claim across project or task; retain original evidence; define same-task genuine reattachment and replay; specify indexed lookup and concurrent/direct-SQL negatives. Bind this additional ownership policy to explicit Owner approval.

The combined existing-link and hardened audit design, whole-row/source retention, RC-only affected writes, legacy fail-closed inventory and exact supplemental0030a allocation are otherwise coherent at design level. Owner C1–C4 remain pending. No code/SQL implemented or executed; prior executable proof inspected, not rerun. No repository file edited by reviewer. No implementation/source/hosted PASS. RM02 remains BLOCKED.
