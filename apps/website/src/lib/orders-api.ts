// apps/website/src/lib/orders-api.ts
import {
  BillingCycle,
  BillingDetailsInput,
  OrderRecordResponse,
  OrderState,
  PaymentRecordResponse,
  ValidatedCartResponse,
} from "@/types/order";

function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL;
  if (!raw) {
    throw new Error("Missing NEXT_PUBLIC_API_URL environment variable");
  }
  return raw.replace(/\/+$/, "");
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (Array.isArray(body?.message)) return body.message.join(". ");
    if (typeof body?.message === "string" && body.message.trim())
      return body.message;
  } catch {
    // Ignore non-JSON bodies
  }
  return fallback;
}

export function buildCartPayload(order: OrderState, expectedTotal?: number) {
  if (!order.plan?.id) {
    throw new Error(
      "No hosting plan selected. Please choose a plan from the pricing page.",
    );
  }
  return {
    productSlug: order.plan.id,
    billingCycle: (order.billingCycle ?? "monthly") as BillingCycle,
    setupMode: order.setupMode,
    migrationDetails:
      order.setupMode === "migrate"
        ? {
            sourceUrl: order.migrationDetails.sourceUrl || "",
            cpanelUser: order.migrationDetails.cpanelUser || "",
            notes: order.migrationDetails.notes || "",
          }
        : undefined,
    domains: order.domains.map((d) => ({ name: d.name, type: d.type })),
    emailPlan: order.selectedEmailPlan
      ? {
          id: order.selectedEmailPlan.id,
          assignedDomain: order.selectedEmailPlan.assignedDomain ?? null,
        }
      : null,
    includeAutoBackup: Boolean(order.includeAutoBackup),
    promoCode: order.promoCode?.trim() || undefined,
    ...(expectedTotal !== undefined ? { expectedTotal } : {}),
  };
}

export async function validateCart(
  order: OrderState,
  expectedTotal?: number,
): Promise<ValidatedCartResponse> {
  const res = await fetch(`${getApiBaseUrl()}/orders/validate-cart`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(buildCartPayload(order, expectedTotal)),
  });

  if (!res.ok) {
    throw new Error(await parseError(res, "Unable to validate your cart."));
  }

  return (await res.json()) as ValidatedCartResponse;
}

export async function createOrder(
  accessToken: string,
  order: OrderState,
  billingDetails: BillingDetailsInput,
  expectedTotal: number,
  idempotencyKey: string,
): Promise<OrderRecordResponse> {
  const res = await fetch(`${getApiBaseUrl()}/orders`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      ...buildCartPayload(order, expectedTotal),
      billingDetails,
      idempotencyKey,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseError(res, "Unable to create your order."));
  }

  return (await res.json()) as OrderRecordResponse;
}

export async function fetchOrderById(
  accessToken: string,
  orderId: string,
): Promise<OrderRecordResponse> {
  const res = await fetch(
    `${getApiBaseUrl()}/orders/${encodeURIComponent(orderId)}`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!res.ok) {
    throw new Error(await parseError(res, "Unable to load order details."));
  }

  return (await res.json()) as OrderRecordResponse;
}

export async function initiateDemoPayment(
  accessToken: string,
  orderId: string,
  expectedTotal: number,
  idempotencyKey: string,
): Promise<{
  order: OrderRecordResponse;
  payment: PaymentRecordResponse;
  idempotentReplay: boolean;
}> {
  const res = await fetch(
    `${getApiBaseUrl()}/orders/${encodeURIComponent(orderId)}/demo-payment`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        expectedTotal,
        idempotencyKey,
      }),
    },
  );

  if (!res.ok) {
    throw new Error(
      await parseError(res, "Demo payment could not be completed."),
    );
  }

  return res.json();
}
