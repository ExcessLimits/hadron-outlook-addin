const MONDAY_API_URL = "https://api.monday.com/v2";

interface MondayResponse {
  data?: Record<string, unknown>;
  errors?: Array<{ message: string }>;
}

const MAX_RETRIES = 3;

export async function mondayQuery(
  token: string,
  query: string,
  variables?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const response = await fetch(MONDAY_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token,
      },
      body: JSON.stringify({ query, variables }),
    });

    if (response.status === 429 && attempt < MAX_RETRIES) {
      const delay = Math.pow(2, attempt) * 1000; // 1s, 2s, 4s
      await new Promise((resolve) => setTimeout(resolve, delay));
      continue;
    }

    if (!response.ok) {
      throw new Error(`Monday.com API error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as MondayResponse;

    if (data.errors?.length) {
      throw new Error(`Monday.com GraphQL error: ${data.errors[0].message}`);
    }

    return data.data || {};
  }

  throw new Error("Monday.com API: max retries exceeded (rate limited)");
}

export function getBoardIds(): Record<string, string> {
  return {
    programs: process.env.MONDAY_BOARD_PROGRAMS || "",
    contacts: process.env.MONDAY_BOARD_CONTACTS || "",
    mgas: process.env.MONDAY_BOARD_MGAS || "",
    reinsurers: process.env.MONDAY_BOARD_REINSURERS || "",
    reinsurance_brokers: process.env.MONDAY_BOARD_RE_BROKERS || "",
    tpas: process.env.MONDAY_BOARD_TPAS || "",
  };
}

export function getBoardIdsForSection(section: "program" | "contact" | "company"): Record<string, string> {
  const all = getBoardIds();
  switch (section) {
    case "program":
      return { programs: all.programs };
    case "contact":
      return { contacts: all.contacts };
    case "company":
      return {
        mgas: all.mgas,
        reinsurers: all.reinsurers,
        reinsurance_brokers: all.reinsurance_brokers,
        tpas: all.tpas,
      };
  }
}
