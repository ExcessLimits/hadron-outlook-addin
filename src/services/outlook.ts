import { EmailContext } from "../types";

/**
 * Extracts structured data from the currently selected email via Office.js.
 * Works in both Outlook Desktop and OWA.
 */
export async function getCurrentEmailContext(): Promise<EmailContext> {
  return new Promise((resolve, reject) => {
    const item = Office.context.mailbox.item;

    if (!item) {
      reject(new Error("No email item is currently selected."));
      return;
    }

    // Get body preview (first 500 chars)
    item.body.getAsync(Office.CoercionType.Text, { asyncContext: "body" }, (result) => {
      if (result.status === Office.AsyncResultStatus.Failed) {
        reject(new Error("Failed to read email body."));
        return;
      }

      const bodyText: string = result.value || "";
      const bodyPreview = bodyText.slice(0, 500).trim();

      const sender = item.from;
      const senderEmail = sender?.emailAddress || "";
      const senderDomain = senderEmail.includes("@")
        ? senderEmail.split("@")[1].toLowerCase()
        : "";

      const recipients = [
        ...(item.to?.map((r) => r.emailAddress) || []),
        ...(item.cc?.map((r) => r.emailAddress) || []),
      ];

      resolve({
        senderName: sender?.displayName || "",
        senderEmail,
        senderDomain,
        subject: item.subject || "",
        bodyPreview,
        dateTime: item.dateTimeCreated?.toISOString() || new Date().toISOString(),
        recipients,
        messageId: item.itemId || "",
      });
    });
  });
}
