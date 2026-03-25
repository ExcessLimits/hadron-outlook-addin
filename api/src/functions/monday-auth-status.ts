import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getToken, deleteToken } from "../lib/token-store.js";
import { mondayQuery } from "../lib/monday-client.js";

async function handler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = request.query.get("userId");
  context.log(`Auth status check — userId: "${userId}"`);

  if (!userId) {
    return { status: 400, jsonBody: { error: "userId query parameter is required" } };
  }

  const token = await getToken(userId);
  context.log(`Token lookup for "${userId}": ${token ? "found" : "NOT FOUND"}`);

  if (!token) {
    return { jsonBody: { authenticated: false } };
  }

  // Try to get user name, but don't fail auth if the query doesn't work
  let userName = "Connected";
  try {
    const data = await mondayQuery(token, "query { me { name } }") as { me?: { name: string } };
    userName = data.me?.name || "Connected";
  } catch (err) {
    context.log(`Could not fetch user name (non-fatal): ${err}`);
    // Token exists — proceed. If it's truly invalid, CRM operations will return 401.
  }

  return {
    jsonBody: {
      authenticated: true,
      user_name: userName,
    },
  };
}

app.http("monday-auth-status", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "monday-auth/status",
  handler,
});

// Disconnect endpoint
async function disconnectHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = request.query.get("userId");
  if (!userId) {
    return { status: 400, jsonBody: { error: "userId query parameter is required" } };
  }

  await deleteToken(userId);
  return { jsonBody: { authenticated: false } };
}

app.http("monday-auth-disconnect", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "monday-auth/disconnect",
  handler: disconnectHandler,
});
