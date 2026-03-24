import { AddinSettings } from "../types";

const SETTINGS_KEY = "hadron_crm_settings";

export function loadSettings(): AddinSettings {
  try {
    const raw = Office.context.roamingSettings.get(SETTINGS_KEY);
    if (raw) return JSON.parse(raw) as AddinSettings;
  } catch {
    // ignore
  }
  return { mondayApiToken: "", anthropicApiKey: "" };
}

export function saveSettings(settings: AddinSettings): Promise<void> {
  return new Promise((resolve, reject) => {
    Office.context.roamingSettings.set(SETTINGS_KEY, JSON.stringify(settings));
    Office.context.roamingSettings.saveAsync((result) => {
      if (result.status === Office.AsyncResultStatus.Failed) {
        reject(new Error("Failed to save settings."));
      } else {
        resolve();
      }
    });
  });
}

export function hasRequiredSettings(settings: AddinSettings): boolean {
  return !!(settings.mondayApiToken);
}
