import { getI18n } from "@/lib/i18n/locale.server";
import { controllerPilotCopy } from "@/lib/i18n/controller-pilot-copy";
import { connection } from "next/server";
import { loadOwnerControllerPilot } from "@/lib/composition/owner-controller-pilot.server";
import { ownerControllerPilotAction } from "./actions";
export default async function OwnerControllerPilotPage() {
  await connection();
  const view = await loadOwnerControllerPilot();
  const { locale } = await getI18n();
  const copy = controllerPilotCopy[locale];
  return <main className="mx-auto max-w-3xl space-y-6 p-8">
    <h1 className="text-2xl">{copy.title}</h1>
    <p>{copy.status}: {copy.states[view.status]}</p>
    {view.status === "unavailable" && <p>{copy.unavailableExplanation}</p>}
    {view.selection && <>
      <dl className="break-all space-y-2">
        <dt>{copy.projectTask}</dt><dd>{view.projectId} / {view.projectTaskId}</dd>
        <dt>{copy.plan}</dt><dd>{view.planRevision}: {view.planFingerprint}</dd>
        <dt>{copy.baseline}</dt><dd>{view.baseline}</dd>
        <dt>{copy.model}</dt><dd>{view.modelId}</dd>
        <dt>{copy.exposure}</dt><dd>{view.maximumExposureUsdMicros}</dd>
        {view.requestFingerprint && <><dt>{copy.request}</dt><dd>{view.requestFingerprint}</dd></>}
      </dl>
      <p>{copy.bounded}</p>
      {view.status === "observed" && <form action={ownerControllerPilotAction}>
        <input type="hidden" name="action" value="prepare"/><input type="hidden" name="selection" value={view.selection}/>
        <button type="submit">{copy.prepare}</button>
      </form>}
      {view.status === "ready" && <form action={ownerControllerPilotAction} className="space-y-4">
        <input type="hidden" name="action" value="execute"/><input type="hidden" name="selection" value={view.selection}/>
        <input type="hidden" name="requestFingerprint" value={view.requestFingerprint}/>
        {Object.entries(copy.risks).map(([name, text]) => <label key={name} className="block"><input type="checkbox" name={name} required/> {text}</label>)}
        <label className="block"><input type="checkbox" name="transmission" required/> {copy.transmission}</label>
        <label className="block"><input type="checkbox" name="egress" required/> {copy.egress}</label>
        <button type="submit">{copy.execute}</button>
      </form>}
      {view.status === "attempted" && <p>{copy.attempted}</p>}
      {["ready", "attempted", "disabled"].includes(view.status) && <form action={ownerControllerPilotAction}>
        <input type="hidden" name="action" value="cleanup"/><input type="hidden" name="selection" value={view.selection}/>
        <button type="submit">{copy.cleanup}</button>
      </form>}
    </>}
  </main>;
}
