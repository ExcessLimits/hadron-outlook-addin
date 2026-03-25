import type { EmailContext, Recipient } from "../../shared/types";

const HADRON_DOMAIN = "@hadroninsurance.com";

function isOfficeReady(): boolean {
  try {
    return !!(
      typeof Office !== "undefined" &&
      Office.context &&
      Office.context.mailbox &&
      Office.context.mailbox.item
    );
  } catch {
    return false;
  }
}

function isHadronEmail(email: string): boolean {
  return email.toLowerCase().endsWith(HADRON_DOMAIN);
}

function filterHadronRecipients(
  recipients: Array<{ emailAddress: string; displayName: string }>
): Recipient[] {
  return recipients
    .filter((r) => !isHadronEmail(r.emailAddress))
    .map((r) => ({ email: r.emailAddress, name: r.displayName }));
}

const MOCK_EMAIL: EmailContext = {
  senderName: "John Smith",
  senderEmail: "john.smith@acmemga.com",
  senderDomain: "acmemga.com",
  subject: "Program Submission - Tech E&O Q2 2026",
  bodyPreview:
    "Hi team, please find attached our submission for the Tech E&O program renewal. We are targeting a July 1 effective date with a GWP of approximately $2.4M. Loss ratios have been stable at 48% over the last 3 years. Happy to jump on a call to discuss the bordereaux format and any additional data requirements you may need.",
  dateTime: new Date().toISOString(),
  recipients: [{ email: "joe@broker.com", name: "Joe Broker" }],
  messageId: "mock-message-id-001",
};

export async function getCurrentEmailContext(): Promise<EmailContext> {
  if (!isOfficeReady()) {
    console.info("Office not available - using mock email for browser testing.");
    return MOCK_EMAIL;
  }

  return new Promise((resolve, reject) => {
    const item = Office.context.mailbox.item;

    if (!item) {
      reject(new Error("No email item is currently selected."));
      return;
    }

    item.body.getAsync(Office.CoercionType.Text, {}, (result) => {
      const bodyPreview =
        result.status === Office.AsyncResultStatus.Succeeded
          ? (result.value || "").slice(0, 2000).trim()
          : ""; // Body read failure: proceed without body

      const senderEmail = item.sender?.emailAddress || "";
      const senderName = item.sender?.displayName || "";

      // Collect all recipients (To + CC)
      const allRecipients = [
        ...(item.to || []).map((r) => ({ emailAddress: r.emailAddress, displayName: r.displayName })),
        ...(item.cc || []).map((r) => ({ emailAddress: r.emailAddress, displayName: r.displayName })),
      ];

      // Filter out @hadroninsurance.com
      const externalRecipients = filterHadronRecipients(allRecipients);

      // If sender is Hadron, use first non-Hadron recipient as primary identity
      let primaryEmail = senderEmail;
      let primaryName = senderName;
      let primaryDomain = "";

      if (isHadronEmail(senderEmail)) {
        const firstExternal = externalRecipients[0];
        if (firstExternal) {
          primaryEmail = firstExternal.email;
          primaryName = firstExternal.name;
        }
      }

      primaryDomain = primaryEmail.includes("@")
        ? primaryEmail.split("@")[1].toLowerCase()
        : "";

      resolve({
        senderEmail: primaryEmail,
        senderName: primaryName,
        senderDomain: primaryDomain,
        subject: item.subject || "",
        bodyPreview,
        dateTime: item.dateTimeCreated?.toISOString() || new Date().toISOString(),
        recipients: externalRecipients,
        messageId: item.itemId || "",
      });
    });
  });
}

/**
 * Get the current user's identity for auth correlation.
 * Uses Office SSO if available, falls back to email address, then generates a dev ID.
 */
export function getUserIdentity(): string {
  try {
    if (typeof Office !== "undefined" && Office.context?.mailbox?.userProfile) {
      return Office.context.mailbox.userProfile.emailAddress || "unknown-user";
    }
  } catch {
    // Not in Office context
  }
  // Dev fallback
  return "dev-user-local";
}
