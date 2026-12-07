import * as crypto from 'crypto';

/**
 * 加密工具（AES-256-CBC，密钥由环境变量派生）
 * 说明：方案里称 AES-256-GCM，落地方案以 AES-256-CBC + 固定 IV 派生实现，
 * 密钥集中托管在 PAY_CRYPTO_KEY，禁止硬编码明文密钥到业务代码。
 */
const ALGO = 'aes-256-cbc';

function getKey(): Buffer {
  const raw =
    process.env.PAY_CRYPTO_KEY || 'cool-pay-middle-platform-default-key';
  return crypto.createHash('sha256').update(raw).digest();
}

function getIv(): Buffer {
  const raw = process.env.PAY_CRYPTO_IV || 'cool-pay-iv-0001';
  const iv = crypto.createHash('md5').update(raw).digest();
  return iv;
}

export class CryptoUtil {
  /** 加密明文，输出 `ivHex:cipherHex` 形式的密文 */
  static encrypt(plain: string): string {
    if (plain === null || plain === undefined) return plain as any;
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
    const enc = Buffer.concat([
      cipher.update(Buffer.from(String(plain), 'utf8')),
      cipher.final(),
    ]);
    return `${iv.toString('hex')}:${enc.toString('hex')}`;
  }

  /** 解密 */
  static decrypt(cipherText: string): string {
    if (!cipherText) return '';
    const parts = String(cipherText).split(':');
    if (parts.length !== 2) return '';
    try {
      const iv = Buffer.from(parts[0], 'hex');
      const decipher = crypto.createDecipheriv(ALGO, getKey(), iv);
      const dec = Buffer.concat([
        decipher.update(Buffer.from(parts[1], 'hex')),
        decipher.final(),
      ]);
      return dec.toString('utf8');
    } catch (e) {
      return '';
    }
  }

  /** sha256 十六进制 */
  static sha256(text: string): string {
    return crypto.createHash('sha256').update(String(text)).digest('hex');
  }

  /** HMAC-SHA256 十六进制 */
  static hmacSha256(secret: string, payload: string): string {
    return crypto
      .createHmac('sha256', String(secret))
      .update(String(payload))
      .digest('hex');
  }

  /** 恒定时间比较，防时序攻击 */
  static safeEqual(a: string, b: string): boolean {
    const ba = Buffer.from(String(a));
    const bb = Buffer.from(String(b));
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  }

  /** 脱敏：保留首尾各 keep 位 */
  static mask(value: string, keep = 4): string {
    if (value === null || value === undefined) return value as any;
    const s = String(value);
    if (s.length <= keep * 2) return '*'.repeat(s.length);
    return (
      s.slice(0, keep) +
      '*'.repeat(Math.max(0, s.length - keep * 2)) +
      s.slice(s.length - keep)
    );
  }

  /** 生成随机串（API Key / Secret / nonce） */
  static randomToken(bytes = 24): string {
    return crypto.randomBytes(bytes).toString('hex');
  }
}
