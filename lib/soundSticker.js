import { proto } from '@whiskeysockets/baileys'

const STICKER_AUDIO_TAG = (26 << 3) | 2
const PATCH_FLAG = Symbol.for('goku-bot.sticker-audio-patch')
const AUDIO_TTL = 60 * 60 * 1000
const pending = new Map()

const keyOf = (fileSha256) => Buffer.from(fileSha256).toString('base64')

export function attachStickerAudio(fileSha256, audioMessage) {
  if (!fileSha256 || !audioMessage) return
  pending.set(keyOf(fileSha256), { bytes: audioMessage, expires: Date.now() + AUDIO_TTL })
  for (const [key, value] of pending) {
    if (value.expires <= Date.now()) pending.delete(key)
  }
}

export function buildAudioMessage(audioMessage) {
  return proto.Message.AudioMessage.encode(audioMessage).finish()
}

export function installStickerAudioPatch() {
  const StickerMessage = proto?.Message?.StickerMessage
  if (!StickerMessage?.encode || StickerMessage.encode[PATCH_FLAG]) return

  const originalEncode = StickerMessage.encode
  const patched = function (message, writer) {
    const result = originalEncode.call(this, message, writer)
    try {
      if (message?.fileSha256) {
        const entry = pending.get(keyOf(message.fileSha256))
        if (entry) result.uint32(STICKER_AUDIO_TAG).bytes(entry.bytes)
      }
    } catch {}
    return result
  }
  patched[PATCH_FLAG] = true
  StickerMessage.encode = patched
}
