import { headers } from "next/headers";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auth } from "@/lib/auth";
import { orders } from "@/db/schema/orders";
import { ProfileForm } from "@/components/account/profile-form";
import { OrderHistoryTable } from "@/components/account/order-history-table";
import { SignOutButton } from "@/components/account/sign-out-button";

export default async function AccountPage() {
  // Guaranteed non-null by src/app/account/layout.tsx, which redirects to
  // /login before this page ever renders without a session.
  const session = (await auth.api.getSession({ headers: await headers() }))!;

  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, session.user.id))
    .orderBy(desc(orders.createdAt));

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            My account
          </h1>
          <p className="mt-1 text-sm text-neutral-500">{session.user.email}</p>
        </div>
        <SignOutButton />
      </div>

      <div className="mt-8 space-y-8">
        <ProfileForm
          name={session.user.name}
          email={session.user.email}
          // additionalFields typing on auth.api.getSession()'s return
          // value can be finicky depending on Better Auth's version —
          // this narrows defensively rather than assuming the shape.
          phone={(session.user as { phone?: string | null }).phone ?? null}
        />

        <div>
          <h2 className="mb-4 text-base font-semibold text-neutral-900">Order history</h2>
          <OrderHistoryTable orders={orderRows} />
        </div>
      </div>
    </div>
  );
}
