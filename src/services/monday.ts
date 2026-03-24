import { MondayItem, BOARD_CONFIGS } from "../types";

const MONDAY_API_URL = "https://api.monday.com/v2";

async function mondayQuery(token: string, query: string, variables?: Record<string, unknown>) {
  const response = await fetch(MONDAY_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`Monday.com API error: ${response.status}`);
  }

  const data = await response.json();

  if (data.errors?.length) {
    throw new Error(`Monday.com GraphQL error: ${data.errors[0].message}`);
  }

  return data.data;
}

/**
 * Search across all configured boards by a text query.
 * Monday.com's search_items searches item names and text columns.
 */
export async function searchAllBoards(
  token: string,
  query: string
): Promise<MondayItem[]> {
  const boardIds = BOARD_CONFIGS.map((b) => b.id).filter((id) => !id.startsWith("TODO_"));

  if (boardIds.length === 0) {
    console.warn("No board IDs configured. Update BOARD_CONFIGS in types/index.ts");
    return [];
  }

  const gql = `
    query SearchItems($boardIds: [ID!]!, $query: String!) {
      items_page_by_column_values(
        limit: 20
        board_id: $boardIds[0]
        columns: []
      ) {
        cursor
        items {
          id
          name
          board { id name }
          column_values { id text value type }
        }
      }
    }
  `;

  // Monday.com v2 search — search_items searches across text columns
  const searchGql = `
    query ($query: String!, $boardIds: [ID!]!) {
      items_by_multiple_column_values(
        board_id: $boardIds
        column_id: "name"
        column_value: $query
        limit: 10
      ) {
        id
        name
        board { id name }
        column_values { id text value type }
      }
    }
  `;

  // Use the search endpoint which is more flexible
  const gqlSearch = `
    query ($query: String!) {
      search_by_column_values(
        board_ids: ${JSON.stringify(boardIds)}
        column_id: "name"
        column_values: [$query]
        limit: 15
      ) {
        id
        name
        board { id name }
        column_values { id text value type }
      }
    }
  `;

  try {
    // Monday.com items search (searches item names across specified boards)
    const gqlItemsSearch = `
      query SearchItems($query: String!) {
        items_page(
          limit: 20
          query_params: {
            rules: [{ column_id: "name", compare_value: [$query], operator: contains_text }]
            board_ids: ${JSON.stringify(boardIds.map(Number))}
          }
        ) {
          items {
            id
            name
            board { id name }
            column_values { id text value type }
          }
        }
      }
    `;

    const data = await mondayQuery(token, gqlItemsSearch, { query });
    return data?.items_page?.items || [];
  } catch (err) {
    console.error("Monday search error:", err);
    return [];
  }
}

/**
 * Get items from a specific board with optional name filter.
 */
export async function getItemsFromBoard(
  token: string,
  boardId: string,
  nameFilter?: string
): Promise<MondayItem[]> {
  const gql = `
    query GetItems($boardId: ID!, $query: String) {
      boards(ids: [$boardId]) {
        items_page(
          limit: 20
          query_params: {
            rules: ${nameFilter ? `[{ column_id: "name", compare_value: [$query], operator: contains_text }]` : "[]"}
          }
        ) {
          items {
            id
            name
            board { id name }
            column_values { id text value type }
          }
        }
      }
    }
  `;

  try {
    const data = await mondayQuery(token, gql, { boardId, query: nameFilter || "" });
    return data?.boards?.[0]?.items_page?.items || [];
  } catch (err) {
    console.error("Monday getItems error:", err);
    return [];
  }
}

/**
 * Log an email as an Update (comment) on a Monday.com item.
 */
export async function logEmailToItem(
  token: string,
  itemId: string,
  emailSummary: string,
  senderEmail: string,
  subject: string,
  dateTime: string
): Promise<boolean> {
  const updateBody = `📧 **Email Logged**
**From:** ${senderEmail}
**Subject:** ${subject}
**Date:** ${new Date(dateTime).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}

${emailSummary}`;

  const gql = `
    mutation CreateUpdate($itemId: ID!, $body: String!) {
      create_update(item_id: $itemId, body: $body) {
        id
      }
    }
  `;

  try {
    await mondayQuery(token, gql, { itemId, body: updateBody });
    return true;
  } catch (err) {
    console.error("Monday log email error:", err);
    return false;
  }
}

/**
 * Create a new item on a Monday.com board.
 * columnValues format: { "column_id": "value" }
 */
export async function createItem(
  token: string,
  boardId: string,
  itemName: string,
  columnValues?: Record<string, string>
): Promise<MondayItem | null> {
  const gql = `
    mutation CreateItem($boardId: ID!, $itemName: String!, $columnValues: JSON) {
      create_item(
        board_id: $boardId
        item_name: $itemName
        column_values: $columnValues
      ) {
        id
        name
        board { id name }
        column_values { id text value type }
      }
    }
  `;

  try {
    const data = await mondayQuery(token, gql, {
      boardId,
      itemName,
      columnValues: columnValues ? JSON.stringify(columnValues) : "{}",
    });
    return data?.create_item || null;
  } catch (err) {
    console.error("Monday createItem error:", err);
    return null;
  }
}

/**
 * Update an existing item's column values.
 */
export async function updateItem(
  token: string,
  boardId: string,
  itemId: string,
  columnValues: Record<string, string>
): Promise<boolean> {
  const gql = `
    mutation UpdateItem($boardId: ID!, $itemId: ID!, $columnValues: JSON!) {
      change_multiple_column_values(
        board_id: $boardId
        item_id: $itemId
        column_values: $columnValues
      ) {
        id
      }
    }
  `;

  try {
    await mondayQuery(token, gql, {
      boardId,
      itemId,
      columnValues: JSON.stringify(columnValues),
    });
    return true;
  } catch (err) {
    console.error("Monday updateItem error:", err);
    return false;
  }
}

/**
 * Fetch column definitions for a board — used to build dynamic create/edit forms.
 */
export async function getBoardColumns(token: string, boardId: string) {
  const gql = `
    query GetColumns($boardId: ID!) {
      boards(ids: [$boardId]) {
        columns {
          id
          title
          type
          settings_str
        }
      }
    }
  `;

  try {
    const data = await mondayQuery(token, gql, { boardId });
    return data?.boards?.[0]?.columns || [];
  } catch (err) {
    console.error("Monday getBoardColumns error:", err);
    return [];
  }
}
