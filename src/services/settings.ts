// Lightweight settings persistence for user preferences (not auth tokens).
// Auth is now handled server-side via OAuth.

interface UserPreferences {
  lastUsedSection?: string;
}

const PREFS_KEY = "hadron_crm_prefs";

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

export function loadPreferences(): UserPreferences {
  try {
    if (isOfficeReady()) {
      const raw = Office.context.roamingSettings.get(PREFS_KEY);
      if (raw) return JSON.parse(raw) as UserPreferences;
    } else {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) return JSON.parse(raw) as UserPreferences;
    }
  } catch {
    // ignore
  }
  return {};
}

export function savePreferences(prefs: UserPreferences): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isOfficeReady()) {
      Office.context.roamingSettings.set(PREFS_KEY, JSON.stringify(prefs));
      Office.context.roamingSettings.saveAsync((result) => {
        if (result.status === Office.AsyncResultStatus.Failed) {
          reject(new Error("Failed to save preferences."));
        } else {
          resolve();
        }
      });
    } else {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      resolve();
    }
  });
}
