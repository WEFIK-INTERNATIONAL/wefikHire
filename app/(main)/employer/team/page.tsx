import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { ActionForm } from "@/components/action-form";
import { buttonDanger, buttonQuiet, card, input, inputInline } from "@/components/styles";
import { Badge, Field, Options, PageHeading } from "@/components/ui";
import { companyInvitation, companyMember, user } from "@/db/schema";
import { db } from "@/lib/db";
import { addMember, cancelInvitation, removeMember, updateMemberRole } from "@/lib/employer-actions";
import { formatDate } from "@/lib/format";
import { requireWorkspace } from "@/lib/session";
import { MEMBER_ROLE, TEAM_ADMIN_ROLES } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Team", robots: { index: false } };

// Every role except owner can be handed out from this page.
const assignableRoles = Object.fromEntries(Object.entries(MEMBER_ROLE).filter(([role]) => role !== "owner"));

// Session and data are read inside this boundary, so navigating here paints at once.
export default function TeamPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { company, role, user: me } = await requireWorkspace();
  const canManage = TEAM_ADMIN_ROLES.includes(role);

  const members = await db
    .select({ id: user.id, name: user.name, email: user.email, role: companyMember.role })
    .from(companyMember)
    .innerJoin(user, eq(user.id, companyMember.userId))
    .where(eq(companyMember.companyId, company.id))
    .orderBy(companyMember.createdAt);
  const invitations = canManage
    ? await db.select().from(companyInvitation).where(eq(companyInvitation.companyId, company.id)).orderBy(companyInvitation.createdAt)
    : [];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeading title="Team" />
      <p className="-mt-4 mb-8 text-muted">People who hire for {company.name}.</p>

      <ul className="space-y-3">
        {members.map((member) => (
          <li key={member.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
            <div className="min-w-0">
              <p className="font-semibold">
                {member.name}
                {member.id === me.id && <span className="font-normal text-muted"> (you)</span>}
              </p>
              <p className="truncate text-sm text-muted">{member.email}</p>
            </div>
            {canManage && member.role !== "owner" ? (
              <div className="flex flex-wrap items-center gap-2">
                <form action={updateMemberRole.bind(null, member.id)} className="flex gap-2">
                  <select name="role" defaultValue={member.role} aria-label={`Role for ${member.name}`} className={inputInline}>
                    <Options labels={assignableRoles} />
                  </select>
                  <button type="submit" className={buttonQuiet}>
                    Save
                  </button>
                </form>
                <form action={removeMember.bind(null, member.id)}>
                  <button type="submit" className={buttonDanger}>
                    Remove<span className="sr-only"> {member.name}</span>
                  </button>
                </form>
              </div>
            ) : (
              <Badge tone={member.role === "owner" ? "brand" : "neutral"}>{MEMBER_ROLE[member.role]}</Badge>
            )}
          </li>
        ))}
      </ul>

      {invitations.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-semibold">Waiting for an answer</h2>
          <ul className="space-y-3">
            {invitations.map((item) => (
              <li key={item.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{item.email}</p>
                  <p className="text-sm text-muted">
                    {MEMBER_ROLE[item.role]} · Invited {formatDate(item.createdAt)}
                  </p>
                </div>
                <form action={cancelInvitation.bind(null, item.id)}>
                  <button type="submit" className={buttonDanger}>
                    Cancel<span className="sr-only"> invitation for {item.email}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canManage ? (
        <section className={`${card} mt-10 p-5 sm:p-8`}>
          <h2 className="text-2xl font-semibold">Add someone</h2>
          <p className="mb-6 mt-2 text-muted">
            Someone with a wefikHire account joins at once. Anyone else gets an invitation to accept after signing up
            with this email address.
          </p>
          <ActionForm action={addMember} submitLabel="Add to team">
            <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
              <Field label="Email">
                <input name="email" type="email" required autoComplete="off" className={input} />
              </Field>
              <Field label="Role">
                <select name="role" defaultValue="recruiter" className={input}>
                  <Options labels={assignableRoles} />
                </select>
              </Field>
            </div>
          </ActionForm>
        </section>
      ) : (
        <p className="mt-8 text-sm text-muted">Only the company owner can add or remove people.</p>
      )}
    </div>
  );
}
