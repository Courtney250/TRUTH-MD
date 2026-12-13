const baileys = require('@whiskeysockets/baileys');
const messageUtils = require('@whiskeysockets/baileys/lib/Utils/messages');

exports.generateWAMessageFromContent = baileys.generateWAMessageFromContent;
exports.generateWAMessageContent = messageUtils.generateWAMessageContent;
exports.normalizeMessageContent = baileys.normalizeMessageContent;
exports.isJidGroup = baileys.isJidGroup;
exports.generateMessageIDV2 = baileys.generateMessageIDV2;
exports.proto = baileys.proto;
exports.WABinary = baileys.WABinary;

if (typeof exports.generateWAMessageContent !== 'function') {
  throw new Error('Installed Baileys version does not expose generateWAMessageContent');
}
