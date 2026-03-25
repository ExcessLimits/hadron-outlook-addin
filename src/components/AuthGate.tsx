import React, { useEffect, useState } from "react";
import { S, colors } from "../styles/theme";
import { checkAuthStatus, getAuthUrl, disconnectMonday, setUserId, AuthError } from "../services/api";
import { getUserIdentity } from "../services/outlook";
import LoadingSpinner from "./LoadingSpinner";

interface Props {
  children: (ctx: { userName: string; onDisconnect: () => Promise<void> }) => React.ReactNode;
}

export default function AuthGate({ children }: Props) {
  const [state, setState] = useState<"checking" | "authenticated" | "unauthenticated">("checking");
  const [userName, setUserName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    setState("checking");
    setError(null);
    try {
      const userId = getUserIdentity();
      setUserId(userId);
      const status = await checkAuthStatus();
      if (status.authenticated) {
        setState("authenticated");
        setUserName(status.user_name || "");
      } else {
        setState("unauthenticated");
      }
    } catch (err) {
      setState("unauthenticated");
    }
  }

  async function handleConnect() {
    setIsConnecting(true);
    setError(null);
    try {
      const authUrl = await getAuthUrl();

      // Open auth popup and poll for completion
      const popup = (typeof Office !== "undefined" && Office.context?.ui?.displayDialogAsync)
        ? await new Promise<null>((resolve) => {
            Office.context.ui.displayDialogAsync(
              authUrl,
              { height: 60, width: 40 },
              (result) => {
                if (result.status === Office.AsyncResultStatus.Failed) {
                  window.open(authUrl, "_blank", "width=500,height=700");
                } else {
                  const dialog = result.value;
                  dialog.addEventHandler(
                    Office.EventType.DialogMessageReceived,
                    (arg: unknown) => {
                      const msg = arg as { message?: string };
                      if (msg.message === "AUTH_SUCCESS") {
                        dialog.close();
                      }
                    }
                  );
                }
                resolve(null);
              }
            );
          })
        : window.open(authUrl, "_blank", "width=500,height=700");

      // Poll auth status until authenticated (handles cross-origin popup communication)
      const pollInterval = setInterval(async () => {
        try {
          const status = await checkAuthStatus();
          if (status.authenticated) {
            clearInterval(pollInterval);
            setState("authenticated");
            setUserName(status.user_name || "");
            setIsConnecting(false);
            // Close popup if still open
            if (popup && "close" in popup) popup.close();
          }
        } catch {
          // Keep polling
        }
      }, 2000);

      // Stop polling after 2 minutes
      setTimeout(() => {
        clearInterval(pollInterval);
        setIsConnecting(false);
      }, 120000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start authentication");
      setIsConnecting(false);
    }
  }

  async function handleDisconnect() {
    try {
      await disconnectMonday();
      setState("unauthenticated");
      setUserName("");
    } catch (err) {
      setError("Failed to disconnect");
    }
  }

  if (state === "checking") {
    return <LoadingSpinner message="Checking connection..." />;
  }

  if (state === "unauthenticated") {
    return (
      <div style={{ textAlign: "center", paddingTop: 40 }}>
        <div style={S.logo}>HADRON CRM</div>
        <div style={{ marginTop: 16, marginBottom: 24, color: colors.textSecondary, fontSize: 13 }}>
          Connect your Monday.com account to get started.
        </div>
        {error && (
          <div style={{ ...S.errorBanner, marginBottom: 16 }}>{error}</div>
        )}
        <button
          style={S.btn("primary")}
          onClick={handleConnect}
          disabled={isConnecting}
        >
          {isConnecting ? "Connecting..." : "Connect to Monday.com"}
        </button>
      </div>
    );
  }

  return <>{children({ userName, onDisconnect: handleDisconnect })}</>;
}
