/** 登入中心現在有沒有回應。 */
export async function isCentralAuthUp(issuer: string): Promise<boolean> {
  try {
    const reply = await fetch(`${issuer.replace(/\/+$/, "")}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(3000) });
    await reply.body?.cancel();
    return reply.ok;
  } catch {
    return false;
  }
}
