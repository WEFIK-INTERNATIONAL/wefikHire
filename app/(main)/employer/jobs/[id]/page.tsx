import { and, desc, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { ActionForm } from "@/components/action-form";
import { SelectAll } from "@/components/applicant-tools";
import { Icon } from "@/components/icons";
import { button, buttonDanger, buttonQuiet, card, input, inputInline, link } from "@/components/styles";
import { Badge, EmptyState, Field, Options, PageHeading } from "@/components/ui";
import { type ProfileSnapshot, type ScreeningQuestion, application, applicationNote, interview, job } from "@/db/schema";
import { db } from "@/lib/db";
import { addNote, cancelInterview, duplicateJob, moveApplications, scheduleInterview } from "@/lib/employer-actions";
import { firstParam, formatDate, formatDateTime, formatExperience, isHttpUrl } from "@/lib/format";
import { isLive } from "@/lib/jobs";
import { matchProfile } from "@/lib/match";
import { requireWorkspace } from "@/lib/session";
import { EDUCATION, INTERVIEW_MODE, INTERVIEW_STATUS, JOB_STATUS, STAGE, WRITE_ROLES, keys, known } from "@/lib/taxonomy";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Applicants", robots: { index: false } };

type Props = PageProps<"/employer/jobs/[id]">;
type Applicant = typeof application.$inferSelect & { match: ReturnType<typeof matchProfile>; rating: number | null };

const BULK_FORM = "move-selected";
// Employers move applicants between every stage except "withdrawn", which belongs to the candidate.
const employerStages = Object.fromEntries(Object.entries(STAGE).filter(([stage]) => stage !== "withdrawn"));
const ORDER = { newest: "Newest first", match: "Best match first", rating: "Highest score first" };

// URL data is read inside this boundary so every link to the route shares one prefetched shell.
export default function JobPipelinePage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const { company, role } = await requireWorkspace();
  if (!isUuid(id)) notFound();
  const canWrite = WRITE_ROLES.includes(role);

  // Every query is scoped by company: another tenant's job id finds nothing.
  const [posting] = await db
    .select({ job, isLive })
    .from(job)
    .where(and(eq(job.id, id), eq(job.companyId, company.id)))
    .limit(1);
  if (!posting) notFound();

  const rows = await db
    .select()
    .from(application)
    .where(and(eq(application.jobId, id), eq(application.companyId, company.id)))
    .orderBy(desc(application.createdAt));
  const ids = rows.map((row) => row.id);
  const [notes, interviews] = ids.length
    ? await Promise.all([
        db.select().from(applicationNote).where(inArray(applicationNote.applicationId, ids)).orderBy(applicationNote.createdAt),
        db.select().from(interview).where(inArray(interview.applicationId, ids)).orderBy(interview.startsAt),
      ])
    : [[], []];

  const averageRating = (applicationId: string) => {
    const scores = notes.flatMap((note) => (note.applicationId === applicationId && note.rating ? [note.rating] : []));
    return scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null;
  };
  const everyone: Applicant[] = rows.map((row) => ({
    ...row,
    match: matchProfile(posting.job, row.snapshot),
    rating: averageRating(row.id),
  }));

  const text = firstParam(query.q)?.trim().toLowerCase();
  const stageFilter = known(STAGE, firstParam(query.stage));
  const order = known(ORDER, firstParam(query.order)) ?? "newest";
  const filtering = Boolean(text || stageFilter);
  const shown = everyone
    .filter((item) => !stageFilter || item.stage === stageFilter)
    .filter(({ snapshot }) => !text || [snapshot.name, snapshot.title, snapshot.city, ...snapshot.skills].join(" ").toLowerCase().includes(text))
    .sort((a, b) =>
      order === "match" ? b.match.score - a.match.score : order === "rating" ? (b.rating ?? 0) - (a.rating ?? 0) : 0,
    );
  const movable = shown.filter((item) => item.stage !== "withdrawn");

  return (
    <>
      <PageHeading title={posting.job.title}>
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={posting.isLive ? "brand" : "neutral"}>
            {posting.job.status === "published" && !posting.isLive ? "Expired" : JOB_STATUS[posting.job.status]}
          </Badge>
          {posting.job.status !== "draft" && !posting.job.suspendedAt && (
            <Link href={`/jobs/${posting.job.slug}`} className={link}>
              View job page
            </Link>
          )}
          {everyone.length > 0 && (
            <a href={`/employer/jobs/${id}/export`} download className={buttonQuiet}>
              Download CSV
            </a>
          )}
          {canWrite && (
            <>
              <form action={duplicateJob.bind(null, id)}>
                <button type="submit" className={buttonQuiet}>
                  Duplicate
                </button>
              </form>
              <Link href={`/employer/jobs/${id}/edit`} className={buttonQuiet}>
                Edit job
              </Link>
            </>
          )}
        </div>
      </PageHeading>

      {posting.job.suspendedAt && (
        <p role="status" className="mb-8 rounded-xl bg-danger/10 px-4 py-3 font-medium text-danger">
          This job was taken down by wefikHire{posting.job.suspendedReason ? `: ${posting.job.suspendedReason}` : ""}. It is
          hidden from candidates.{" "}
          <Link href="/contact" className="underline underline-offset-4">
            Contact support
          </Link>{" "}
          if you think this is a mistake.
        </p>
      )}

      {everyone.length === 0 ? (
        <EmptyState>No applications yet. Share your job page to reach more candidates.</EmptyState>
      ) : (
        <>
          <Form action={`/employer/jobs/${id}`} className={`${card} mb-5 grid gap-4 p-4 sm:grid-cols-[1fr_12rem_13rem_auto] sm:items-end`}>
            <Field label="Find an applicant">
              <input name="q" defaultValue={firstParam(query.q)} placeholder="Name, skill or city" className={input} />
            </Field>
            <Field label="Stage">
              <select name="stage" defaultValue={stageFilter ?? ""} className={input}>
                <option value="">All stages</option>
                {keys(STAGE).map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE[stage]} ({everyone.filter((item) => item.stage === stage).length})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Order">
              <select name="order" defaultValue={order} className={input}>
                <Options labels={ORDER} />
              </select>
            </Field>
            <button type="submit" className={buttonQuiet}>
              Show
            </button>
          </Form>

          {canWrite && movable.length > 1 && (
            <form
              id={BULK_FORM}
              action={moveApplications}
              className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-subtle px-4 py-3"
            >
              <SelectAll form={BULK_FORM} count={movable.length} />
              <select name="stage" defaultValue="review" aria-label="Stage for everyone selected" className={inputInline}>
                <Options labels={employerStages} />
              </select>
              <input
                name="message"
                maxLength={1000}
                aria-label="Message to everyone selected (optional)"
                placeholder="Message to them (optional)"
                className={`${input} min-w-48 flex-1 basis-56`}
              />
              <button type="submit" className={buttonQuiet}>
                Move selected
              </button>
            </form>
          )}

          {shown.length === 0 && (
            <EmptyState>
              Nobody matches.{" "}
              <Link href={`/employer/jobs/${id}`} className={link}>
                Show all {everyone.length}
              </Link>
            </EmptyState>
          )}

          {keys(STAGE).map((stage) => {
            const inStage = shown.filter((applicant) => applicant.stage === stage);
            if (inStage.length === 0) return null;
            return (
              <section key={stage} className="mb-10">
                <h2 className="mb-3 text-xl font-semibold">
                  {STAGE[stage]}{" "}
                  <span className="font-sans text-base font-normal text-muted">
                    ({inStage.length}
                    {filtering && " shown"})
                  </span>
                </h2>
                <ul className="space-y-4">
                  {inStage.map((applicant) => (
                    <ApplicantCard
                      key={applicant.id}
                      applicant={applicant}
                      questions={posting.job.questions}
                      notes={notes.filter((note) => note.applicationId === applicant.id)}
                      interviews={interviews.filter((item) => item.applicationId === applicant.id)}
                      canWrite={canWrite}
                      canNote={role !== "viewer"}
                      selectable={canWrite && movable.length > 1}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </>
  );
}

function ApplicantCard({
  applicant,
  questions,
  notes,
  interviews,
  canWrite,
  canNote,
  selectable,
}: {
  applicant: Applicant;
  questions: ScreeningQuestion[];
  notes: (typeof applicationNote.$inferSelect)[];
  interviews: (typeof interview.$inferSelect)[];
  canWrite: boolean;
  canNote: boolean;
  selectable: boolean;
}) {
  const { id, snapshot, answers, stage, match, rating } = applicant;
  const active = stage !== "withdrawn";
  return (
    <li className={`${card} p-5 sm:p-6`}>
      <div className="flex items-start gap-4">
        {selectable && active && (
          <input type="checkbox" name="ids" value={id} form={BULK_FORM} aria-label={`Select ${snapshot.name}`} className="mt-1.5 size-5 accent-brand" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                {snapshot.name}
                {rating && (
                  <Badge tone="brand">
                    <Icon name="star" className="size-3.5 fill-current" />
                    {rating.toFixed(1)}
                    <span className="sr-only"> out of 5</span>
                  </Badge>
                )}
              </h3>
              <p className="text-sm text-muted">
                {snapshot.title} · {snapshot.city} · {formatExperience(snapshot.experienceYears)}
                {snapshot.education !== "none" && ` · ${EDUCATION[snapshot.education as keyof typeof EDUCATION] ?? snapshot.education}`}
              </p>
            </div>
            <p className="text-sm text-muted">Applied {formatDate(applicant.createdAt)}</p>
          </div>

          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
            <a href={`tel:${snapshot.phone}`} className={link}>
              {snapshot.phone}
            </a>
            <a href={`mailto:${snapshot.email}`} className={link}>
              {snapshot.email}
            </a>
            {snapshot.resumeFileId && (
              <a href={`/files/${snapshot.resumeFileId}`} target="_blank" rel="noopener" className={link}>
                Resume (PDF)
              </a>
            )}
            {snapshot.resumeUrl && isHttpUrl(snapshot.resumeUrl) && (
              <a href={snapshot.resumeUrl} target="_blank" rel="noopener noreferrer nofollow" className={link}>
                Resume link
              </a>
            )}
          </p>

          {/* Facts side by side, never a verdict: the employer decides. */}
          <ul aria-label="Compared with this job" className="mt-4 flex flex-wrap gap-1.5">
            {match.fits.map((fit) => (
              <li key={fit}>
                <Badge tone="brand">
                  <Icon name="check" className="size-3.5" />
                  {fit}
                </Badge>
              </li>
            ))}
            {match.gaps.map((gap) => (
              <li key={gap}>
                <Badge>{gap}</Badge>
              </li>
            ))}
          </ul>

          <ProfileDetails snapshot={snapshot} />

          {questions.some((question) => answers[question.id]) && (
            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              {questions.map(
                (question) =>
                  answers[question.id] && (
                    <div key={question.id}>
                      <dt className="text-muted">{question.label}</dt>
                      <dd className="whitespace-pre-line first-letter:uppercase">{answers[question.id]}</dd>
                    </div>
                  ),
              )}
            </dl>
          )}

          {interviews.length > 0 && (
            <ul aria-label="Interviews" className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              {interviews.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Icon name="calendar" className="size-4 text-brand" />
                  <span className={item.status === "cancelled" ? "text-muted line-through" : "font-medium"}>
                    {formatDateTime(item.startsAt)} · {INTERVIEW_MODE[item.mode]}
                  </span>
                  <Badge tone={item.status === "accepted" ? "brand" : item.status === "declined" ? "danger" : item.status === "cancelled" ? "neutral" : "warn"}>
                    {INTERVIEW_STATUS[item.status]}
                  </Badge>
                  {canWrite && item.status !== "cancelled" && (
                    <form action={cancelInterview.bind(null, item.id)}>
                      <button type="submit" className={`${buttonDanger} min-h-9`}>
                        Cancel
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 border-t border-border pt-2">
            <details className="text-sm">
              <summary className="min-h-11 cursor-pointer content-center font-medium text-brand">Team notes ({notes.length})</summary>
              <ul className="space-y-2">
                {notes.map((note) => (
                  <li key={note.id} className="rounded-xl bg-subtle px-3 py-2">
                    <p className="whitespace-pre-line">{note.body}</p>
                    <p className="mt-1 text-xs text-muted">
                      {note.authorName} · {formatDate(note.createdAt)}
                      {note.rating && ` · ${note.rating} out of 5`}
                    </p>
                  </li>
                ))}
              </ul>
              {canNote && (
                <form action={addNote.bind(null, id)} className="my-3 flex flex-wrap items-end gap-2">
                  <label className="min-w-48 flex-1">
                    <span className="sr-only">Add a note about {snapshot.name}</span>
                    <textarea name="body" required maxLength={2000} rows={2} placeholder="Add a note. Candidates never see these." className={input} />
                  </label>
                  <select name="rating" defaultValue="" aria-label={`Score for ${snapshot.name}`} className={inputInline}>
                    <option value="">No score</option>
                    {[5, 4, 3, 2, 1].map((score) => (
                      <option key={score} value={score}>
                        {score} out of 5
                      </option>
                    ))}
                  </select>
                  <button type="submit" className={buttonQuiet}>
                    Add note
                  </button>
                </form>
              )}
            </details>

            {canWrite && active && (
              <details className="text-sm">
                <summary className="min-h-11 cursor-pointer content-center font-medium text-brand">Schedule an interview</summary>
                <ActionForm action={scheduleInterview.bind(null, id)} submitLabel="Send invitation" className="my-3 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Date and time (India)">
                      <input name="startsAt" type="datetime-local" required className={input} />
                    </Field>
                    <Field label="Minutes">
                      <input name="minutes" type="number" required min={10} max={480} step={5} defaultValue={30} className={input} />
                    </Field>
                    <Field label="How">
                      <select name="mode" defaultValue="in_person" className={input}>
                        <Options labels={INTERVIEW_MODE} />
                      </select>
                    </Field>
                  </div>
                  <Field label="Address, meeting link or who will call">
                    <input name="place" required maxLength={300} className={input} />
                  </Field>
                  <Field label="Note to the candidate (optional)">
                    <textarea name="note" maxLength={1000} rows={2} placeholder="What to bring, who to ask for" className={input} />
                  </Field>
                </ActionForm>
              </details>
            )}
          </div>

          {canWrite && active && (
            <form action={moveApplications} className="mt-3 flex flex-wrap gap-2 border-t border-border pt-4">
              <input type="hidden" name="ids" value={id} />
              <select name="stage" defaultValue={stage} aria-label={`Stage for ${snapshot.name}`} className={inputInline}>
                <Options labels={employerStages} />
              </select>
              <input
                name="message"
                maxLength={1000}
                aria-label={`Message to ${snapshot.name} (optional)`}
                placeholder="Message to the candidate (optional)"
                className={`${input} min-w-48 flex-1 basis-56`}
              />
              <button type="submit" className={button}>
                Move
              </button>
            </form>
          )}
        </div>
      </div>
    </li>
  );
}

/** The rest of what the candidate sent: summary, skills, languages, study and past jobs. */
function ProfileDetails({ snapshot }: { snapshot: ProfileSnapshot }) {
  const { summary, skills, languages, qualification, workHistory = [] } = snapshot;
  return (
    <div className="mt-4 space-y-2 text-sm">
      {summary && <p className="max-w-[75ch] whitespace-pre-line text-base">{summary}</p>}
      {skills.length > 0 && <p className="text-muted">Skills: {skills.join(", ")}</p>}
      {languages.length > 0 && <p className="text-muted">Languages: {languages.join(", ")}</p>}
      {qualification && <p className="text-muted">Qualification: {qualification}</p>}
      {workHistory.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer content-center font-medium text-brand">Work history ({workHistory.length})</summary>
          <ol className="space-y-3 border-l-2 border-brand-soft pl-4">
            {workHistory.map((entry, index) => (
              <li key={index}>
                <p className="font-medium">
                  {entry.role}
                  {entry.company && ` at ${entry.company}`}
                </p>
                {(entry.start || entry.end) && <p className="text-muted">{[entry.start, entry.end].filter(Boolean).join(" to ")}</p>}
                {entry.details && <p className="mt-1">{entry.details}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
