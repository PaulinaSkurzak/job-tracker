"use client";

import { ExternalLinkIcon, PencilIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { useApplicationDialog } from "@/components/applications/application-dialog-context";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SkillChips } from "@/components/skill-chips";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useApplication, useDeleteApplication } from "@/lib/applications";
import { STATUS_LABELS, type Status } from "@/lib/board";
import { formatDateTime, formatDay } from "@/lib/dates";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{children}</div>
    </div>
  );
}

/** Side panel with one application's details and status history. Opens when a card is clicked. */
export function ApplicationSheet({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { data: application, isPending, isError } = useApplication(id);
  const { openEdit } = useApplicationDialog();
  const remove = useDeleteApplication();
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <Sheet open={id !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        {isError ? (
          <SheetHeader>
            <SheetTitle>Could not load this application</SheetTitle>
            <SheetDescription>It may have been deleted. Close the panel and refresh the board.</SheetDescription>
          </SheetHeader>
        ) : isPending || !application ? (
          <SheetHeader>
            <SheetTitle>
              <Skeleton className="h-6 w-48" />
            </SheetTitle>
            <SheetDescription asChild>
              <Skeleton className="h-4 w-32" />
            </SheetDescription>
          </SheetHeader>
        ) : (
          <>
            <SheetHeader>
              <SheetTitle className="text-lg">{application.role_title}</SheetTitle>
              <SheetDescription>
                {application.company.name}
                {application.location ? ` · ${application.location}` : ""}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-col gap-5 px-4 pb-6">
              <div className="grid grid-cols-2 gap-2">
                <Field label="Status">{application.status_display}</Field>
                <Field label="Resume match">
                  {application.match_score === null ? "Not scored" : `${application.match_score}%`}
                </Field>
                <Field label="Term">
                  {application.term || "Not set"}
                  {application.coop_months ? ` · ${application.coop_months} mo` : ""}
                </Field>
                <Field label={application.date_applied ? "Applied" : "Deadline"}>
                  {application.date_applied
                    ? formatDay(application.date_applied)
                    : application.deadline
                      ? formatDay(application.deadline)
                      : "Not set"}
                </Field>
              </div>

              <section aria-labelledby="sheet-skills">
                <h3 id="sheet-skills" className="mb-1.5 text-sm font-medium">Skills</h3>
                {application.skills === null ? (
                  // The API sends null when there is nothing to compare; the description tells us which side is missing.
                  <p className="text-sm text-muted-foreground">
                    {application.job_description?.trim() ? (
                      <>
                        <Link href="/resumes" className="underline">Make a resume active</Link> to compare it with this posting.
                      </>
                    ) : (
                      "Add the job description to see which skills it asks for."
                    )}
                  </p>
                ) : application.skills.matched.length + application.skills.missing.length === 0 ? (
                  <p className="text-sm text-muted-foreground">The job description mentions no skills the matcher knows.</p>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <div>
                      <h4 className="mb-1 text-xs text-muted-foreground">Missing from your resume</h4>
                      <SkillChips skills={application.skills.missing} tone="missing" />
                    </div>
                    <div>
                      <h4 className="mb-1 text-xs text-muted-foreground">In your resume</h4>
                      <SkillChips skills={application.skills.matched} tone="have" />
                    </div>
                  </div>
                )}
              </section>

              {application.contacts.length > 0 && (
                <section>
                  <h3 className="mb-1.5 text-sm font-medium">Contacts</h3>
                  <ul className="flex flex-wrap gap-1.5">
                    {application.contacts.map((contact) => (
                      <li key={contact.id} className="rounded-md bg-muted px-2 py-1 text-sm">
                        {contact.name}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section>
                <h3 className="mb-1.5 text-sm font-medium">History</h3>
                <ol className="flex flex-col">
                  {[...application.status_history].reverse().map((change) => (
                    <li
                      key={change.changed_at + change.to_status}
                      className="flex justify-between gap-3 border-t py-1.5 text-sm"
                    >
                      <span>
                        {change.from_status
                          ? `${STATUS_LABELS[change.from_status as Status] ?? change.from_status} → ${STATUS_LABELS[change.to_status]}`
                          : `Added as ${STATUS_LABELS[change.to_status]}`}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">{formatDateTime(change.changed_at)}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <div className="flex flex-wrap gap-2">
                {application.job_url && (
                  <Button variant="outline" asChild>
                    <a href={application.job_url} target="_blank" rel="noopener noreferrer">
                      Job posting <ExternalLinkIcon />
                    </a>
                  </Button>
                )}
                <Button variant="outline" onClick={() => openEdit(application.id)}>
                  <PencilIcon /> Edit
                </Button>
                <Button variant="outline" onClick={() => setConfirmDelete(true)} aria-label={`Delete ${application.role_title}`}>
                  <Trash2Icon />
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
      {application && (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {application.role_title} at {application.company.name}?</AlertDialogTitle>
              <AlertDialogDescription>Its status history goes too. This can&apos;t be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-white hover:bg-destructive/90"
                onClick={() =>
                  remove.mutate(application.id, {
                    onSuccess: () => {
                      toast.success(`Deleted ${application.role_title}`);
                      onClose();
                    },
                    onError: () => toast.error("Could not delete the application. Try again."),
                  })
                }
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </Sheet>
  );
}
