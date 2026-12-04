export async function api(
  path: string,
  data?: unknown,
  options: RequestInit = {},
) {
  const res = await fetch(`/api/commerce/${path}`, {
    method: data === undefined ? "GET" : "POST",
    credentials: "same-origin",
    ...(data === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }),
    ...options,
  });
  const value = await res.json();
  if (!res.ok)
    throw new Error(
      value.error || "Não foi possível concluir. Tente novamente.",
    );
  return value;
}
export function track(event: string, details: Record<string, unknown> = {}) {
  const w = window as Window & {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  };
  // Public funnel only. Purchases require a verified server event and production approval.
  w.gtag?.("event", event, details);
  const meta: Record<string, string> = {
    view_item_list: "ViewContent",
    begin_checkout: "InitiateCheckout",
  };
  if (meta[event]) w.fbq?.("track", meta[event], details);
  else w.fbq?.("trackCustom", event, details);
}
export async function sendFile(
  file: File,
  videoId: string,
  admin = false,
  kind = "material",
) {
  if (file.size > 20 * 1024 * 1024)
    throw new Error("Cada arquivo deve ter até 20 MB.");
  return api(`files?video=${videoId}&admin=${admin}&kind=${kind}`, undefined, {
    method: "POST",
    headers: {
      "Content-Type": file.type,
      "X-File-Name": encodeURIComponent(file.name),
    },
    body: file,
  });
}
