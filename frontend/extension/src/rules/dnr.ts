type Rule = Browser.declarativeNetRequest.Rule;
type HeaderInfo = Browser.declarativeNetRequest.ModifyHeaderInfo;

const XHR: `${Browser.declarativeNetRequest.ResourceType}`[] = ["xmlhttprequest"];
const XHR_AND_MEDIA: `${Browser.declarativeNetRequest.ResourceType}`[] = ["xmlhttprequest", "media", "other"];

const set = (header: string, value: string): HeaderInfo => ({ header, operation: "set", value });
const remove = (header: string): HeaderInfo => ({ header, operation: "remove" });

const CORS_RESPONSE: HeaderInfo[] = [
  set("Access-Control-Allow-Origin", "*"),
  set("Access-Control-Allow-Methods", "GET, HEAD, POST, OPTIONS"),
  set("Access-Control-Expose-Headers", "*"),
  set("Access-Control-Allow-Headers", "*"),
];

const IOS_USER_AGENT = "com.google.ios.youtube/20.11.6 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X)";

function impersonate(origin: string): HeaderInfo[] {
  return [set("Origin", origin), set("Referer", `${origin}/`), set("X-Origin", origin)];
}

import { extensionLogger } from "../observability/telemetry";

export const EXCLUDED_INITIATOR_DOMAINS = [
  "youtube.com",
  "music.youtube.com",
  "googlevideo.com",
];

export const DNR_RULES: Rule[] = [
  // 1. InnerTube Music client impersonation + CORS
  {
    id: 1,
    priority: 1,
    condition: {
      urlFilter: "||music.youtube.com/youtubei/",
      resourceTypes: XHR,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      requestHeaders: impersonate("https://music.youtube.com"),
      responseHeaders: CORS_RESPONSE,
    },
  },
  // 2. InnerTube Web client impersonation + CORS
  {
    id: 2,
    priority: 1,
    condition: {
      urlFilter: "||www.youtube.com/youtubei/",
      resourceTypes: XHR,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      requestHeaders: impersonate("https://www.youtube.com"),
      responseHeaders: CORS_RESPONSE,
    },
  },
  // 3. YouTube.js session bootstrap scripts CORS bypass
  {
    id: 3,
    priority: 1,
    condition: {
      urlFilter: "||www.youtube.com/sw.js_data",
      resourceTypes: XHR,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      responseHeaders: CORS_RESPONSE,
    },
  },
  // 4. YouTube iframe API CORS bypass
  {
    id: 4,
    priority: 1,
    condition: {
      urlFilter: "||www.youtube.com/iframe_api",
      resourceTypes: XHR,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      responseHeaders: CORS_RESPONSE,
    },
  },
  // 5. YouTube player script deciphering CORS bypass
  {
    id: 5,
    priority: 1,
    condition: {
      urlFilter: "||www.youtube.com/s/player/",
      resourceTypes: XHR,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      responseHeaders: CORS_RESPONSE,
    },
  },
  // 6. Audio stream fetching from googlevideo.com (impersonate YouTube Origin/Referer)
  {
    id: 6,
    priority: 1,
    condition: {
      urlFilter: "||googlevideo.com/",
      resourceTypes: XHR_AND_MEDIA,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      requestHeaders: impersonate("https://www.youtube.com").slice(0, 2),
      responseHeaders: CORS_RESPONSE,
    },
  },
  // 7. Direct Opus/AAC URLs minted for native clients must NOT carry Origin or Referer
  {
    id: 7,
    priority: 2,
    condition: {
      urlFilter: "||googlevideo.com/*c=VISIONOS",
      resourceTypes: XHR_AND_MEDIA,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      requestHeaders: [remove("Origin"), remove("Referer")],
      responseHeaders: CORS_RESPONSE,
    },
  },
  {
    id: 8,
    priority: 2,
    condition: {
      urlFilter: "||googlevideo.com/*c=IOS",
      resourceTypes: XHR_AND_MEDIA,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      requestHeaders: [
        remove("Origin"),
        remove("Referer"),
        set("User-Agent", IOS_USER_AGENT),
      ],
      responseHeaders: CORS_RESPONSE,
    },
  },
  {
    id: 9,
    priority: 2,
    condition: {
      urlFilter: "||googlevideo.com/*c=ANDROID_MUSIC",
      resourceTypes: XHR_AND_MEDIA,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      requestHeaders: [remove("Origin"), remove("Referer")],
      responseHeaders: CORS_RESPONSE,
    },
  },
  // 10. iOS InnerTube player requests must carry the matching iOS User-Agent
  {
    id: 10,
    priority: 2,
    condition: {
      urlFilter: "||music.youtube.com/youtubei/v1/player*alt=json",
      resourceTypes: XHR,
      excludedInitiatorDomains: EXCLUDED_INITIATOR_DOMAINS,
    },
    action: {
      type: "modifyHeaders",
      requestHeaders: [
        remove("Origin"),
        remove("Referer"),
        remove("X-Origin"),
        set("User-Agent", IOS_USER_AGENT),
      ],
      responseHeaders: CORS_RESPONSE,
    },
  },
];

export async function registerDnrRules(): Promise<void> {
  try {
    const existingRules = await browser.declarativeNetRequest.getDynamicRules();
    const existingRuleIds = existingRules.map((rule) => rule.id);
    await browser.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingRuleIds,
      addRules: DNR_RULES,
    });
    extensionLogger.info(
      { ruleCount: DNR_RULES.length },
      "Declarative Net Request rules active",
    );
  } catch (err) {
    extensionLogger.error({ err }, "Failed to update dynamic DNR rules");
  }
}
