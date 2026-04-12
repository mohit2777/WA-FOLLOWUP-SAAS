import { NextRequest, NextResponse } from "next/server";
import { getStripeClient } from "@/lib/stripe";
import { prisma } from "@/lib/db";
import Stripe from "stripe";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = getStripeClient().webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    console.error("Stripe webhook signature verification failed:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const workspaceId = session.metadata?.workspaceId;
      const plan = session.metadata?.plan;

      if (workspaceId && plan && session.subscription) {
        const subscription = await getStripeClient().subscriptions.retrieve(
          session.subscription as string
        );

        const periodStart = subscription.items?.data?.[0]?.current_period_start
          ?? Math.floor(Date.now() / 1000);
        const periodEnd = subscription.items?.data?.[0]?.current_period_end
          ?? Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;

        await prisma.subscription.upsert({
          where: { workspaceId },
          create: {
            workspaceId,
            stripeCustomerId: session.customer as string,
            stripeSubscriptionId: subscription.id,
            plan,
            status: "active",
            currentPeriodStart: new Date(periodStart * 1000),
            currentPeriodEnd: new Date(periodEnd * 1000),
          },
          update: {
            stripeSubscriptionId: subscription.id,
            plan,
            status: "active",
            currentPeriodStart: new Date(periodStart * 1000),
            currentPeriodEnd: new Date(periodEnd * 1000),
            cancelAtPeriodEnd: false,
          },
        });
      }
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      const sub = await prisma.subscription.findFirst({
        where: { stripeCustomerId: customerId },
      });

      if (sub) {
        const status = subscription.status === "active" ? "active"
          : subscription.status === "past_due" ? "past_due"
          : subscription.status === "canceled" ? "canceled"
          : subscription.status === "trialing" ? "trialing"
          : "inactive";

        const periodStart = subscription.items?.data?.[0]?.current_period_start
          ?? Math.floor(Date.now() / 1000);
        const periodEnd = subscription.items?.data?.[0]?.current_period_end
          ?? Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;

        await prisma.subscription.update({
          where: { id: sub.id },
          data: {
            status,
            currentPeriodStart: new Date(periodStart * 1000),
            currentPeriodEnd: new Date(periodEnd * 1000),
            cancelAtPeriodEnd: subscription.cancel_at_period_end,
          },
        });
      }
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      await prisma.subscription.updateMany({
        where: { stripeCustomerId: customerId },
        data: {
          status: "canceled",
          stripeSubscriptionId: null,
        },
      });
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;

      await prisma.subscription.updateMany({
        where: { stripeCustomerId: customerId },
        data: { status: "past_due" },
      });
      break;
    }

    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;
      const subscriptionId = (invoice as any).subscription as string | null;

      if (subscriptionId) {
        const stripeSubscription = await getStripeClient().subscriptions.retrieve(subscriptionId);
        const periodStart = stripeSubscription.items?.data?.[0]?.current_period_start
          ?? Math.floor(Date.now() / 1000);
        const periodEnd = stripeSubscription.items?.data?.[0]?.current_period_end
          ?? Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;

        await prisma.subscription.updateMany({
          where: { stripeCustomerId: customerId },
          data: {
            status: "active",
            currentPeriodStart: new Date(periodStart * 1000),
            currentPeriodEnd: new Date(periodEnd * 1000),
          },
        });
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
