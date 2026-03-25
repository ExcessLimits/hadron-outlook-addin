import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getToken } from "../lib/token-store.js";
import { mondayQuery, getBoardIds } from "../lib/monday-client.js";
import type { CreateRecordRequest, CreateRecordResponse } from "../../../shared/types.js";

const BOARD_NAMES: Record<string, string> = {
  programs: "Programs",
  contacts: "Contacts",
  mgas: "MGAs",
  reinsurers: "Reinsurers",
  reinsurance_brokers: "Reinsurance Brokers",
  tpas: "TPAs",
};

interface CreateItemResult {
  create_item?: { id: string; name: string };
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

  let body: CreateRecordRequest;
  try {
    body = (await request.json()) as CreateRecordRequest;
  } catch {
    return { status: 400, jsonBody: { error: "Invalid request body" } };
  }

  if (!body.board_type || !body.item_name) {
    return { status: 400, jsonBody: { error: "board_type and item_name are required" } };
  }

  const boardIds = getBoardIds();
  const boardId = boardIds[body.board_type];
  if (!boardId) {
    return { status: 400, jsonBody: { error: `Unknown board type: ${body.board_type}` } };
  }

  try {
    // Create the item
    const createGql = `
      mutation CreateItem($boardId: ID!, $itemName: String!) {
        create_item(board_id: $boardId, item_name: $itemName) {
          id
          name
        }
      }
    `;

    const data = (await mondayQuery(token, createGql, {
      boardId,
      itemName: body.item_name,
    })) as CreateItemResult;

    const newItem = data?.create_item;
    if (!newItem) {
      return { status: 500, jsonBody: { error: "Failed to create item" } };
    }

    // If a note was provided, log it as an update
    if (body.note) {
      const logGql = `
        mutation CreateUpdate($itemId: ID!, $body: String!) {
          create_update(item_id: $itemId, body: $body) { id }
        }
      `;
      await mondayQuery(token, logGql, { itemId: newItem.id, body: body.note });
    }

    const response: CreateRecordResponse = {
      success: true,
      item_id: newItem.id,
      item_name: newItem.name,
      board_name: BOARD_NAMES[body.board_type] || body.board_type,
    };

    return { jsonBody: response };
  } catch (err) {
    context.error(`Create record error: ${err}`);
    return { status: 500, jsonBody: { error: "Failed to create record" } };
  }
}

app.http("create-record", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "create-record",
  handler,
});
