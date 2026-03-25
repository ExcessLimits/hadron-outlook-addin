import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";

async function handler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = request.query.get("userId");
  if (!userId) {
    return { status: 400, jsonBody: { error: "userId query parameter is required" } };
  }

  const clientId = process.env.MONDAY_CLIENT_ID;
  const redirectUri = process.env.MONDAY_OAUTH_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    context.error("MONDAY_CLIENT_ID or MONDAY_OAUTH_REDIRECT_URI not configured");
    return { status: 500, jsonBody: { error: "OAuth not configured" } };
  }

  // Encode userId in state parameter so callback can associate the token
  const state = Buffer.from(JSON.stringify({ userId })).toString("base64url");

  const authUrl = `https://auth.monday.com/oauth2/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;

  return { jsonBody: { authUrl } };
}

app.http("monday-auth-start", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "monday-auth/start",
  handler,
});
