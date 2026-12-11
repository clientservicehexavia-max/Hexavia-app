import { useAppTheme } from "@/hooks/useAppTheme";
import { StatusBar } from "expo-status-bar";
import { RotateCcw, Sparkles, WifiOff, X } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

type Props = {
  title?: string;
  baseUrl?: string;
};

function buildBotpressHtml(isDark: boolean): string {
  const palette = isDark
    ? {
        bg: "#0B1120",
        heroGrad:
          "linear-gradient(145deg, rgba(76, 95, 171, 0.22) 0%, #151D30 58%, #0B1120 100%)",
        card: "#151D30",
        surface: "#1D263B",
        border: "#243049",
        borderStrong: "#334375",
        ink: "#F8FAFC",
        muted: "#94A3B8",
        accent: "#93A8FF",
        accentSolid: "#4C5FAB",
        chipBg: "#1E2949",
        chipText: "#CBD5E1",
        ring: "rgba(147, 168, 255, 0.24)",
        shadow: "0 14px 34px rgba(0, 0, 0, 0.35)",
      }
    : {
        bg: "#F5F7FB",
        heroGrad:
          "linear-gradient(145deg, #EEF2FF 0%, #F5F7FB 60%, #FFFFFF 100%)",
        card: "#FFFFFF",
        surface: "#F8FAFC",
        border: "#E5E7EB",
        borderStrong: "#C7D2FE",
        ink: "#111827",
        muted: "#6B7280",
        accent: "#4C5FAB",
        accentSolid: "#4C5FAB",
        chipBg: "#EEF2FF",
        chipText: "#374151",
        ring: "rgba(76, 95, 171, 0.18)",
        shadow: "0 12px 30px rgba(15, 23, 42, 0.06)",
      };

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <style>
      :root {
        --bg: ${palette.bg};
        --hero: ${palette.heroGrad};
        --card: ${palette.card};
        --surface: ${palette.surface};
        --border: ${palette.border};
        --border-strong: ${palette.borderStrong};
        --ink: ${palette.ink};
        --muted: ${palette.muted};
        --accent: ${palette.accent};
        --accent-solid: ${palette.accentSolid};
        --chip-bg: ${palette.chipBg};
        --chip-text: ${palette.chipText};
        --ring: ${palette.ring};
        --shadow: ${palette.shadow};
      }
      * {
        box-sizing: border-box;
        -webkit-tap-highlight-color: transparent;
      }
      html, body {
        min-height: 100%;
        height: 100%;
        margin: 0;
        background: var(--bg);
        color: var(--ink);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #root {
        min-height: 100%;
        display: flex;
        flex-direction: column;
        padding: 18px 16px 28px;
        gap: 14px;
        background: var(--bg);
      }
      .hero {
        background: var(--hero);
        border: 1px solid var(--border);
        border-radius: 24px;
        padding: 20px;
        box-shadow: var(--shadow);
      }
      .badge-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 14px;
      }
      .orb {
        width: 44px;
        height: 44px;
        border-radius: 15px;
        background: linear-gradient(135deg, #4C5FAB 0%, #6D82E6 100%);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 8px 20px rgba(76, 95, 171, 0.28);
      }
      .pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 12px;
        border-radius: 999px;
        background: var(--chip-bg);
        border: 1px solid var(--border-strong);
        color: var(--accent);
        font-size: 12px;
        font-weight: 600;
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #10B981;
        box-shadow: 0 0 0 5px rgba(16, 185, 129, 0.2);
        animation: pulse 1.9s infinite ease-in-out;
      }
      .hero h1 {
        margin: 0;
        font-size: 22px;
        line-height: 1.25;
        font-weight: 700;
        letter-spacing: -0.2px;
        color: var(--ink);
      }
      .hero p {
        margin: 8px 0 0;
        font-size: 14px;
        line-height: 1.5;
        color: var(--muted);
      }
      .cta {
        margin-top: 16px;
        width: 100%;
        border: 0;
        border-radius: 16px;
        background: var(--accent-solid);
        color: #FFFFFF;
        padding: 14px 16px;
        font-size: 14px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(76, 95, 171, 0.26);
      }
      .cta:active {
        opacity: 0.9;
        transform: scale(0.99);
      }
      .section {
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 22px;
        padding: 16px;
      }
      .section-title {
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.9px;
        color: var(--muted);
        font-weight: 700;
        margin: 0 0 12px;
      }
      .prompts {
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .prompt-btn {
        width: 100%;
        text-align: left;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 12px 14px;
        color: var(--chip-text);
        font-size: 13px;
        font-weight: 500;
        line-height: 1.4;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        cursor: pointer;
      }
      .prompt-btn:active {
        opacity: 0.85;
      }
      .arrow {
        color: var(--accent);
        font-weight: 700;
        font-size: 15px;
        flex-shrink: 0;
      }
      .helper {
        text-align: center;
        color: var(--muted);
        font-size: 12px;
        line-height: 1.5;
        padding: 2px 10px;
      }
      @keyframes pulse {
        0% { transform: scale(0.9); opacity: 0.75; }
        50% { transform: scale(1.1); opacity: 1; }
        100% { transform: scale(0.9); opacity: 0.75; }
      }
    </style>
  </head>
  <body>
    <div id="root">
      <div class="hero">
        <div class="badge-row">
          <div class="orb" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
            </svg>
          </div>
          <div class="pill">
            <span class="dot"></span>
            <span id="status-text">Connecting...</span>
          </div>
        </div>
        <h1>How can Hexavia AI help?</h1>
        <p>Ask questions about tasks, team projects, workflows, or get help drafting updates.</p>
        <button class="cta" id="open-chat-btn" type="button">
          Open Conversation
        </button>
      </div>

      <div class="section">
        <div class="section-title">Quick prompts</div>
        <div class="prompts">
          <button class="prompt-btn" data-prompt="Help me organize today's team tasks" type="button">
            <span>Help me organize today's team tasks</span>
            <span class="arrow">→</span>
          </button>
          <button class="prompt-btn" data-prompt="Draft a clear client project update" type="button">
            <span>Draft a clear client project update</span>
            <span class="arrow">→</span>
          </button>
          <button class="prompt-btn" data-prompt="Summarize next steps for an active project" type="button">
            <span>Summarize next steps for an active project</span>
            <span class="arrow">→</span>
          </button>
        </div>
      </div>

      <div class="helper">
        Powered by Hexavia Assistant. Your chat window opens automatically once connected.
      </div>
    </div>

    <script>
      function setReadyState() {
        var el = document.getElementById("status-text");
        if (el) el.textContent = "Assistant ready";
      }

      function openAssistant(optionalPrompt) {
        try {
          if (window.botpress && typeof window.botpress.open === "function") {
            window.botpress.open();
            if (optionalPrompt && typeof window.botpress.sendMessage === "function") {
              setTimeout(function () {
                try { window.botpress.sendMessage(optionalPrompt); } catch (e) {}
              }, 350);
            }
            return true;
          }
          if (window.botpressWebChat && typeof window.botpressWebChat.sendEvent === "function") {
            window.botpressWebChat.sendEvent({ type: "show" });
            return true;
          }
        } catch (err) {}
        return false;
      }

      window.__openHexaviaAssistant = openAssistant;

      document.getElementById("open-chat-btn").addEventListener("click", function () {
        openAssistant();
      });

      var promptButtons = document.querySelectorAll("[data-prompt]");
      for (var i = 0; i < promptButtons.length; i++) {
        promptButtons[i].addEventListener("click", function (ev) {
          var prompt = ev.currentTarget.getAttribute("data-prompt");
          openAssistant(prompt);
        });
      }
    </script>
    <script src="https://cdn.botpress.cloud/webchat/v3.3/inject.js" defer></script>
    <script src="https://files.bpcontent.cloud/2025/10/27/11/20251027114219-1CQ5NIYZ.js" defer></script>
  </body>
</html>`;
}

const injectedOpenChat = `
  (function () {
    var tries = 0;
    var opened = false;
    var timer = setInterval(function () {
      tries += 1;
      if (window.botpress && typeof window.botpress.on === "function" && !window.__bpReadyHooked) {
        window.__bpReadyHooked = true;
        try {
          window.botpress.on("webchat:ready", function () {
            if (typeof setReadyState === "function") setReadyState();
            if (!opened && typeof window.botpress.open === "function") {
              opened = true;
              window.botpress.open();
            }
          });
        } catch (e) {}
      }
      if (!opened && window.botpress && typeof window.botpress.open === "function") {
        try {
          window.botpress.open();
          if (typeof setReadyState === "function") setReadyState();
          opened = true;
          clearInterval(timer);
          return;
        } catch (e) {}
      }
      if (!opened && window.botpressWebChat && window.botpressWebChat.sendEvent) {
        window.botpressWebChat.sendEvent({ type: "show" });
        if (typeof setReadyState === "function") setReadyState();
        opened = true;
        clearInterval(timer);
        return;
      }
      if (tries > 60) clearInterval(timer);
    }, 200);
  })();
  true;
`;

export default function BotpressFab({
  title = "Hexavia Assistant",
  baseUrl = "https://hexavia.cloud",
}: Props) {
  const [open, setOpen] = useState(false);
  const [webViewKey, setWebViewKey] = useState(0);
  const [hasError, setHasError] = useState(false);
  const { isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const htmlSource = useMemo(
    () => ({ html: buildBotpressHtml(isDark) }),
    [isDark],
  );

  const handleReload = () => {
    setHasError(false);
    setWebViewKey((k) => k + 1);
  };

  return (
    <>
      {/* Floating Assistant Trigger */}
      <View
        className="absolute right-5 bottom-6"
        style={{
          shadowColor: isDark ? "#000000" : "#4C5FAB",
          shadowOpacity: isDark ? 0.45 : 0.28,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }}
      >
        <Pressable
          onPress={() => {
            setHasError(false);
            setOpen(true);
          }}
          className="flex-row items-center gap-2 rounded-full bg-[#4C5FAB] px-4 py-3.5 border border-white/25 dark:border-[#93A8FF]/35 active:opacity-90"
          accessibilityRole="button"
          accessibilityLabel="Open Hexavia AI assistant"
        >
          <View className="relative h-6 w-6 items-center justify-center rounded-full bg-white/15">
            <Sparkles size={14} color="#FFFFFF" />
            <View className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#4C5FAB] bg-emerald-400" />
          </View>
          <Text className="font-kumbhBold text-[13px] text-white">Ask AI</Text>
        </Pressable>
      </View>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setOpen(false)}
      >
        <View
          className="flex-1 bg-[#F5F7FB] dark:bg-[#0B1120]"
          style={{
            paddingTop: Platform.OS === "ios" ? insets.top : 0,
            paddingBottom: insets.bottom,
          }}
        >
          <StatusBar style={isDark ? "light" : "dark"} />

          {/* Redesigned Assistant Header */}
          <View className="flex-row items-center justify-between border-b border-gray-200 dark:border-[#243049] bg-white dark:bg-[#151D30] px-4 py-3.5">
            <View className="flex-1 flex-row items-center pr-3">
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-2xl border border-[#E0E7FF] dark:border-[#334375] bg-[#EEF2FF] dark:bg-[#1E2949]">
                <Sparkles size={18} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text
                  className="font-kumbhBold text-[16px] text-[#111827] dark:text-slate-50"
                  numberOfLines={1}
                >
                  {title}
                </Text>
                <View className="mt-0.5 flex-row items-center gap-1.5">
                  <View className="h-2 w-2 rounded-full bg-emerald-500" />
                  <Text className="font-kumbh text-[11px] text-[#6B7280] dark:text-slate-400">
                    Online
                  </Text>
                </View>
              </View>
            </View>

            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={handleReload}
                className="h-9 w-9 items-center justify-center rounded-full border border-gray-200 dark:border-[#27344E] bg-[#F5F7FB] dark:bg-[#1D263B] active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Reload assistant"
              >
                <RotateCcw size={16} color={colors.iconMuted} />
              </Pressable>
              <Pressable
                onPress={() => setOpen(false)}
                className="h-9 w-9 items-center justify-center rounded-full border border-gray-200 dark:border-[#27344E] bg-[#F5F7FB] dark:bg-[#1D263B] active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Close AI assistant"
              >
                <X size={18} color={colors.text} />
              </Pressable>
            </View>
          </View>

          {/* Assistant Body */}
          <View className="flex-1">
            {hasError ? (
              <View className="flex-1 items-center justify-center px-6">
                <View className="w-full max-w-sm items-center rounded-[24px] border border-gray-100 dark:border-[#243049] bg-white dark:bg-[#151D30] p-6">
                  <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-red-50 dark:bg-red-950/50">
                    <WifiOff size={22} color="#EF4444" />
                  </View>
                  <Text className="font-kumbhBold text-base text-[#111827] dark:text-slate-50">
                    Unable to load assistant
                  </Text>
                  <Text className="mt-1.5 text-center font-kumbh text-xs leading-5 text-[#6B7280] dark:text-slate-400">
                    Check your internet connection and try reloading Hexavia
                    Assistant.
                  </Text>
                  <Pressable
                    onPress={handleReload}
                    className="mt-5 w-full items-center justify-center rounded-2xl bg-[#4C5FAB] py-3.5 active:opacity-90"
                  >
                    <Text className="font-kumbhBold text-sm text-white">
                      Try Again
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <WebView
                key={`${isDark ? "dark" : "light"}-${webViewKey}`}
                originWhitelist={["https://*", "http://*"]}
                source={{ ...htmlSource, baseUrl }}
                style={{ flex: 1, backgroundColor: colors.canvas }}
                javaScriptEnabled
                domStorageEnabled
                mixedContentMode="always"
                injectedJavaScript={injectedOpenChat}
                startInLoadingState
                onError={() => setHasError(true)}
                renderLoading={() => (
                  <View className="absolute inset-0 items-center justify-center bg-[#F5F7FB] dark:bg-[#0B1120]">
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text className="mt-3 font-kumbh text-xs text-[#6B7280] dark:text-slate-400">
                      Starting Hexavia Assistant...
                    </Text>
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}
