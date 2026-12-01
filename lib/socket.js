import { Browsers, makeCacheableSignalKeyStore } from '@whiskeysockets/baileys'

export function socketOptions({ version, logger, state }) {
  return {
    version,
    logger,
    printQRInTerminal: false,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    browser: Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false,
    generateHighQualityLinkPreview: true,
    syncFullHistory: true,
    retryRequestDelayMs: 10,
    transactionOpts: { maxCommitRetries: 10, delayBetweenTriesMs: 10 },
    maxMsgRetryCount: 15,
    appStateMacVerification: { patch: false, snapshot: false },
    getMessage: async () => undefined,
  }
}
