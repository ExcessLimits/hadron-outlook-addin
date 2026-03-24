import { AddinSettings } from "../types";

const SETTINGS_KEY = "hadron_crm_settings";

function isOfficeReady(): boolean {
  try {
    return !!(
      typeof Office !== "undefined" &&
      Office.context &&
      Office.context.roamingSettings
    );
  } catch {
    return false;
  }
}

export function loadSettings(): AddinSettings {
  try {
    if (isOfficeReady()) {
      const raw = Office.context.roamingSettings.get(SETTINGS_KEY);
      if (raw) return JSON.parse(raw) as AddinSettings;
    } else {
      // Browser fallback for local testing outside Outlook
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) return JSON.parse(raw) as AddinSettings;
    }
  } catch {
    // ignore
  }
  return { mondayApiToken: "", anthropicApiKey: "" };
}

export function saveSettings(settings: AddinSettings): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isOfficeReady()) {
      Office.context.roamingSettings.set(SETTINGS_KEY, JSON.stringify(settings));
      Office.context.roamingSettings.saveAsync((result) => {
        if (result.status === Office.AsyncResultStatus.Failed) {
          reject(new Error("Failed to save settings."));
        } else {
          resolve();
        }
      });
    } else {
      // Browser fallback for local testing outside Outlook
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      resolve();
    }
  });
}

export function hasRequiredSettings(settings: AddinSettings): boolean {
  return !!(settings.mondayApiToken);
}