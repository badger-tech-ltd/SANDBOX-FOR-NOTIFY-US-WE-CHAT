export default async (request, context) => {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");

  if (!id) {
    // Fall through to static HTML for non-specific IDs
    return context.next();
  }

  // Fetch the slip from the Advice Slip API
  const apiRes = await fetch(`https://api.adviceslip.com/advice/${id}`);
  const data = await apiRes.json();

  if (!data.slip) {
    return context.next();
  }

  const advice = data.slip.advice;
  const adviceUrl = `https://notifyuswechat.com/advice.html?id=${id}`;

  // Fetch the base HTML (static advice.html) and inject dynamic OG tags
  const response = await context.next();
  const html = await response.text();

  const injected = html
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="NotifyUs Advice — ${escapeAttr(advice.slice(0, 80))}">`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${escapeAttr(advice)}">`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${adviceUrl}">`);

  return new Response(injected, {
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
};

function escapeAttr(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}
