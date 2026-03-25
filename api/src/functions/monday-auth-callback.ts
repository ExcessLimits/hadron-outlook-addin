import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { setToken } from "../lib/token-store.js";

async function handler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const code = request.query.get("code");
  const state = request.query.get("state");

  context.log(`OAuth callback received — code: ${code ? "present" : "missing"}, state: ${state ? "present" : "missing"}`);

  if (!code || !state) {
    return { status: 400, headers: { "Content-Type": "text/html" }, body: errorPage("Missing code or state parameter") };
  }

  let userId: string;
  try {
    const decoded = JSON.parse(Buffer.from(state, "base64url").toString());
    userId = decoded.userId;
    context.log(`Decoded userId from state: ${userId}`);
  } catch (err) {
    context.error(`State decode failed: ${err}`);
    return { status: 400, headers: { "Content-Type": "text/html" }, body: errorPage("Invalid state parameter") };
  }

  const clientId = process.env.MONDAY_CLIENT_ID;
  const clientSecret = process.env.MONDAY_CLIENT_SECRET;
  const redirectUri = process.env.MONDAY_OAUTH_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    context.error("Monday OAuth env vars not configured");
    return { status: 500, headers: { "Content-Type": "text/html" }, body: errorPage("OAuth not configured on server") };
  }

  try {
    // Exchange code for access token
    context.log("Exchanging code for token...");
    const tokenResponse = await fetch("https://auth.monday.com/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    const responseText = await tokenResponse.text();
    context.log(`Monday token response status: ${tokenResponse.status}`);
    context.log(`Monday token response body: ${responseText}`);

    if (!tokenResponse.ok) {
      return { status: 500, headers: { "Content-Type": "text/html" }, body: errorPage(`Token exchange failed (${tokenResponse.status}): ${responseText}`) };
    }

    let tokenData: { access_token?: string };
    try {
      tokenData = JSON.parse(responseText);
    } catch {
      return { status: 500, headers: { "Content-Type": "text/html" }, body: errorPage(`Invalid token response: ${responseText}`) };
    }

    if (!tokenData.access_token) {
      return { status: 500, headers: { "Content-Type": "text/html" }, body: errorPage(`No access_token in response: ${responseText}`) };
    }

    await setToken(userId, tokenData.access_token);
    context.log(`Token stored for user: ${userId}`);

    const html = `<!DOCTYPE html>
<html><body style="font-family: system-ui, sans-serif; text-align: center; padding-top: 60px; color: #02473B;">
<h2>Connected to Monday.com</h2>
<p>You can close this window and return to Outlook.</p>
<script>
  try {
    if (window.opener) {
      window.opener.postMessage({ type: "AUTH_SUCCESS" }, "*");
    }
  } catch(e) {}
  try {
    var script = document.createElement("script");
    script.src = "https://appsforoffice.microsoft.com/lib/1/hosted/office.js";
    script.onload = function() {
      Office.onReady(function() {
        if (Office.context && Office.context.ui) {
          Office.context.ui.messageParent("AUTH_SUCCESS");
        }
      });
    };
    document.head.appendChild(script);
  } catch(e) {}
  setTimeout(function() { window.close(); }, 3000);
</script>
</body></html>`;

    return {
      headers: { "Content-Type": "text/html" },
      body: html,
    };
  } catch (err) {
    context.error(`OAuth callback error: ${err}`);
    return { status: 500, headers: { "Content-Type": "text/html" }, body: errorPage(`Unexpected error: ${err}`) };
  }
}

function errorPage(message: string): string {
  return `<!DOCTYPE html>
<html><body style="font-family: system-ui, sans-serif; text-align: center; padding-top: 60px; color: #DC2626;">
<h2>Authentication Failed</h2>
<p>${message}</p>
</body></html>`;
}

app.http("monday-auth-callback", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "monday-auth/callback",
  handler,
});
