import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getToken } from "../lib/token-store.js";
import { mondayQuery } from "../lib/monday-client.js";
import type { LogEmailRequest, LogEmailResponse } from "../../../shared/types.js";

interface CreateUpdateResult {
  create_update?: { id: string };
}

async function handler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = request.query.get("userId");
  if (!userId) {
    return { status: 400, jsonBody: { error: "userId is required" } };
  }

  const token = await getToken(userId);
  if (!token) {
    return { status: 401, jsonBody: { error: "Not authenticated" } };
  }

  let body: LogEmailRequest;
  try {
    body = (await request.json()) as LogEmailRequest;
  } catch {
    return { status: 400, jsonBody: { error: "Invalid request body" } };
  }

  if (!body.item_id || !body.note) {
    return { status: 400, jsonBody: { error: "item_id and note are required" } };
  }

  try {
    const gql = `
      mutation CreateUpdate($itemId: ID!, $body: String!) {
        create_update(item_id: $itemId, body: $body) {
          id
        }
      }
    `;

    const data = (await mondayQuery(token, gql, {
      itemId: body.item_id,
      body: body.note,
    })) as CreateUpdateResult;

    const response: LogEmailResponse = {
      success: true,
      update_id: data.create_update?.id,
    };

    return { jsonBody: response };
  } catch (err) {
    context.error(`Log email error: ${err}`);
    return { status: 500, jsonBody: { error: "Failed to log email" } };
  }
}

app.http("log-email", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "log-email",
  handler,
});
