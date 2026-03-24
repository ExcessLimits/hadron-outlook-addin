import { EmailContext } from "../types";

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

const MOCK_EMAIL: EmailContext = {
  senderName: "John Smith",
  senderEmail: "john.smith@acmemga.com",
  senderDomain: "acmemga.com",
  subject: "Program Submission — Tech E&O Q2 2026",
  bodyPreview: "Hi team, please find attached our submission for the Tech E&O program renewal. We are targeting a July 1 effective date with a GWP of approximately $2.4M. Loss ratios have been stable at 48% over the last 3 years. Happy to jump on a call to discuss.",
  dateTime: new Date().toISOString(),
  recipients: ["underwriting@hadroninsurance.com"],
  messageId: "mock-message-id-001",
};

export async function getCurrentEmailContext(): Promise<EmailContext> {
  if (!isOfficeReady()) {
    console.info("Office not available — using mock email for browser testing.");
    return MOCK_EMAIL;
  }

  return new Promise((resolve, reject) => {
    const item = Office.context.mailbox.item;

    if (!item) {
      reject(new Error("No email item is currently selected."));
      return;
    }

    item.body.getAsync(Office.CoercionType.Text, {}, (result) => {
      if (result.status === Office.AsyncResultStatus.Failed) {
        reject(new Error("Failed to read email body."));
        return;
      }

      const bodyPreview = (result.value || "").slice(0, 500).trim();
      const sender = item.from;
      const senderEmail = sender?.emailAddress || "";
      const senderDomain = senderEmail.includes("@")
        ? senderEmail.split("@")[1].toLowerCase()
        : "";

      resolve({
        senderName: sender?.displayName || "",
        senderEmail,
        senderDomain,
        subject: item.subject || "",
        bodyPreview,
        dateTime: item.dateTimeCreated?.toISOString() || new Date().toISOString(),
        recipients: [
          ...(item.to?.map((r) => r.emailAddress) || []),
          ...(item.cc?.map((r) => r.emailAddress) || []),
        ],
        messageId: item.itemId || "",
      });
    });
  });
}