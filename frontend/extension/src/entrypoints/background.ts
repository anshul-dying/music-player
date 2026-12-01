import { registerDnrRules } from "../rules/dnr";
import {
  checkAuth,
  getAccount,
  authenticatedFetch,
} from "../auth/youtubeAuth";
import { createMessageHandler } from "../messaging/handleMessage";
import { initExtensionTelemetry } from "../observability/telemetry";
import { APP_ORIGINS } from "../security/appOrigins";
import { originOf } from "../security/origins";

export default defineBackground(() => {
  const { logger, reporter } = initExtensionTelemetry("background", {
    endpoint: APP_ORIGINS[0] ? `${APP_ORIGINS[0]}/api/telemetry/errors` : undefined,
  });

  // Register dynamic DNR rules on background startup & install
  registerDnrRules();
  browser.runtime.onInstalled?.addListener(() => {
    registerDnrRules();
  });

  const handleMessage = createMessageHandler({
    allowedOrigins: APP_ORIGINS,
    extensionOrigin: originOf(browser.runtime.getURL("/")) ?? "",
    getVersion: () => browser.runtime.getManifest().version,
    checkAuth,
    getAccount,
    authenticatedFetch,
  });

  browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    handleMessage(msg, sender)
      .then((res) => {
        sendResponse(res);
      })
      .catch((err) => {
        logger.error({ err, channel: "runtime.onMessage" }, "Background message handler failed");
        reporter.captureException(err, { source: "extension", route: "runtime.onMessage" });
        sendResponse({ error: err?.message || String(err) });
      });
    return true;
  });

  if (browser.runtime.onMessageExternal) {
    browser.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
      handleMessage(msg, sender)
        .then((res) => {
          sendResponse(res);
        })
        .catch((err) => {
          logger.error(
            { err, channel: "runtime.onMessageExternal" },
            "External background message handler failed",
          );
          reporter.captureException(err, {
            source: "extension",
            route: "runtime.onMessageExternal",
          });
          sendResponse({ error: err?.message || String(err) });
        });
      return true;
    });
  }
});
