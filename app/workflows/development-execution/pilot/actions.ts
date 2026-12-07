"use server";
import { redirect } from "next/navigation";
import { submitOwnerControllerPilot } from "@/lib/composition/owner-controller-pilot.server";
export async function ownerControllerPilotAction(form: FormData) {
  await submitOwnerControllerPilot(form);
  redirect("/workflows/development-execution/pilot");
}
