/** Facts about the current adapter, not an approval issuer or a billing estimator.
 * Session spend and account stop thresholds are not a proven absolute charge ceiling.
 * Existing Owner consent lacks a separately bound residual-financial-risk decision.
 */
export const openAIAgentsFinancialSemantics = Object.freeze({
  internalReservation: "pac_admission_allocation_only" as const,
  providerSessionLimit: "best_effort_may_overrun" as const,
  providerConsumedCents: "delayed_rounded_down_observation" as const,
  maximumGuaranteedActualBillingUsdMicros: null,
  actualBillingUsdMicros: null,
  ownerAcceptedResidualRisk: false as const,
  liveStartAdmissible: false as const,
  reason: "financial_risk_acceptance_unavailable" as const,
});
export function blockedOpenAIAgentsFinancialStart() {
  return Object.freeze({ status: "blocked" as const, reason: openAIAgentsFinancialSemantics.reason, runtimeDispatchAllowed: false as const });
}
