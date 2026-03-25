import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getToken } from "../lib/token-store.js";
import { mondayQuery } from "../lib/monday-client.js";
import type { LastUpdateResponse } from "../../../shared/types.js";

interface UpdatesResult {
  items?: Array<{
    updates?: Array<{
      body: string;
      created_at: string;
      creator: { name: string };
    }>;
  }>;
}

async function handler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = request.query.get("userId");
  const itemId = request.query.get("item_id");

  if (!userId || !itemId) {
    return { status: 400, jsonBody: { error: "userId and item_id are required" } };
  }

  const token = await getToken(userId);
  if (!token) {
    return { status: 401, jsonBody: { error: "Not authenticated" } };
  }

  try {
    const gql = `
      query GetLastUpdate($itemId: [ID!]!) {
        items(ids: $itemId) {
          updates(limit: 1) {
            body
            created_at
            creator { name }
          }
        }
      }
    `;

    const data = (await mondayQuery(token, gql, { itemId: [itemId] })) as UpdatesResult;
    const update = data?.items?.[0]?.updates?.[0];

    const response: LastUpdateResponse = {
      update: update
        ? {
            body: update.body,
            created_at: update.created_at,
            creator_name: update.creator.name,
          }
        : null,
    };

    return { jsonBody: response };
  } catch (err) {
    context.error(`Get last update error: ${err}`);
    return { status: 500, jsonBody: { error: "Failed to fetch update" } };
  }
}

app.http("get-last-update", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "get-last-update",
  handler,
});
