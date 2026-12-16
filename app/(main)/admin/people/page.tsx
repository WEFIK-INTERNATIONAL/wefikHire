import { desc, eq, ilike, or } from "drizzle-orm";
import type { Metadata } from "next";
import Form from "next/form";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { buttonQuiet, card, input, inputInline } from "@/components/styles";
import { Badge, EmptyState, Field, PageHeading } from "@/components/ui";
import { company, companyMember, platformAdmin, user, userSuspension } from "@/db/schema";
import { blockPerson, unblockPerson } from "@/lib/admin-actions";
import { db } from "@/lib/db";
import { firstParam, formatDate } from "@/lib/format";
import { likePattern } from "@/lib/jobs";
import { requireAdmin } from "@/lib/session";
import { MEMBER_ROLE } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "People", robots: { index: false } };

export default function PeoplePage(props: PageProps<"/admin/people">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/admin/people">) {
  await requireAdmin();
  const q = firstParam((await searchParams).q)?.trim().slice(0, 100);
  // Who they are and where they hire. Profiles and resumes are not shown: staff do not need them here.
  const people = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      companyName: company.name,
      role: companyMember.role,
      staff: platformAdmin.userId,
      blockedReason: userSuspension.reason,
    })
    .from(user)
    .leftJoin(companyMember, eq(companyMember.userId, user.id))
    .leftJoin(company, eq(company.id, companyMember.companyId))
    .leftJoin(platformAdmin, eq(platformAdmin.userId, user.id))
    .leftJoin(userSuspension, eq(userSuspension.userId, user.id))
    .where(q ? or(ilike(user.name, likePattern(q)), ilike(user.email, likePattern(q))) : undefined)
    .orderBy(desc(user.createdAt))
    .limit(50);

  return (
    <>
      <PageHeading title="People" />
      <Form action="/admin/people" className={`${card} mb-6 flex flex-wrap items-end gap-3 p-4`}>
        <Field label="Name or email" className="min-w-56 flex-1">
          <input name="q" defaultValue={q} className={input} />
        </Field>
        <button type="submit" className={buttonQuiet}>
          Search
        </button>
      </Form>
      {people.length === 0 ? (
        <EmptyState>Nobody matches.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {people.map((person) => (
            <li key={person.id} className={`${card} flex flex-wrap items-center justify-between gap-4 p-4`}>
              <div className="min-w-0">
                <h2 className="flex flex-wrap items-center gap-2 font-sans text-base font-semibold tracking-normal">
                  {person.name}
                  {person.staff && <Badge tone="brand">Staff</Badge>}
                  {person.blockedReason && <Badge tone="danger">Blocked</Badge>}
                </h2>
                <p className="text-sm text-muted">
                  {person.email}
                  {person.companyName && person.role && ` · ${MEMBER_ROLE[person.role]} at ${person.companyName}`} · Joined{" "}
                  {formatDate(person.createdAt)}
                  {person.blockedReason && ` · ${person.blockedReason}`}
                </p>
              </div>
              {!person.staff &&
                (person.blockedReason ? (
                  <form action={unblockPerson.bind(null, person.id)}>
                    <button type="submit" className={buttonQuiet}>
                      Unblock
                    </button>
                  </form>
                ) : (
                  <form action={blockPerson.bind(null, person.id)} className="flex gap-2">
                    <input name="reason" required maxLength={500} placeholder="Reason" aria-label={`Reason for blocking ${person.name}`} className={`${inputInline} w-40`} />
                    <button
                      type="submit"
                      className="min-h-11 rounded-full border border-danger px-4 font-medium text-danger hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      Block
                    </button>
                  </form>
                ))}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
