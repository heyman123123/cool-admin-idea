import { Provide } from '@midwayjs/core';
import * as crypto from 'crypto';

/** 对称加密算法常量 */
const ALGORITHM = 'aes-256-gcm';
/** GCM 推荐 IV 长度（字节） */
const IV_LENGTH = 12;
/** 派生密钥长度（字节） */
const KEY_LENGTH = 32;
/** 平台 Key 固定前缀 */
const PLATFORM_KEY_PREFIX = 'sk-';
/** 平台 Key 脱敏前缀展示长度 */
const DISPLAY_PREFIX_LEN = 8;

/**
 * 密钥密码学服务（密钥安全唯一实现点，AG-3）
 *
 * - 厂商 Key：GCM 模式对称加解密，主密钥由环境变量 AI_SECRET 派生（sha256 → 32 字节）
 * - 平台 Key：只存哈希摘要，明文仅生成时返回一次
 * 缺失 AI_SECRET 时快速失败，绝不静默降级。
 */
@Provide()
export class AiCryptoService {
  /** 派生密钥缓存（惰性计算，避免每次加解密重复派生） */
  private derivedKey: Buffer | null = null;

  /**
   * 由 AI_SECRET 派生 32 字节密钥；缺失/过短则抛错快速失败
   */
  private getKey(): Buffer {
    if (this.derivedKey) {
      return this.derivedKey;
    }
    const secret = process.env.AI_SECRET;
    if (!secret || secret.length < 16) {
      throw new Error(
        '[ai] 缺少环境变量 AI_SECRET（厂商 Key 加密主密钥，需 >=16 字节，建议 32 字节随机串）'
      );
    }
    // sha256 摘要固定输出 32 字节，可直接作为 AES-256 密钥
    this.derivedKey = crypto
      .createHash('sha256')
      .update(secret, 'utf8')
      .digest()
      .subarray(0, KEY_LENGTH);
    return this.derivedKey;
  }

  /**
   * GCM 模式加密
   * @param plain 明文（厂商 Key）
   * @returns `base64(iv):base64(authTag):base64(ciphertext)`
   */
  encrypt(plain: string): string {
    if (plain === null || plain === undefined || plain === '') {
      throw new Error('[ai] encrypt: 待加密内容为空');
    }
    const key = this.getKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(String(plain), 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    return [
      iv.toString('base64'),
      authTag.toString('base64'),
      ciphertext.toString('base64'),
    ].join(':');
  }

  /**
   * GCM 模式解密
   * @param cipher 加密串（`base64(iv):base64(authTag):base64(ciphertext)`）
   */
  decrypt(cipher: string): string {
    if (!cipher) {
      throw new Error('[ai] decrypt: 密文为空');
    }
    const parts = String(cipher).split(':');
    if (parts.length !== 3) {
      throw new Error('[ai] decrypt: 密文格式非法，应为 iv:tag:ct');
    }
    const [ivB64, tagB64, ciphertextB64] = parts;
    const key = this.getKey();
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      key,
      Buffer.from(ivB64, 'base64')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextB64, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  }

  /**
   * sha256 摘要（hex，64 位）；平台 Key 入库/校验用
   */
  sha256(text: string): string {
    return crypto
      .createHash('sha256')
      .update(String(text), 'utf8')
      .digest('hex');
  }

  /**
   * 生成平台 Key：`sk-` + 32 位随机（hex），返回明文 + sha256 摘要 + 脱敏前缀
   * 明文仅生成接口响应返回一次，库中只存 hash + prefix。
   */
  genPlatformKey(): { plain: string; hash: string; prefix: string } {
    const random = crypto.randomBytes(16).toString('hex'); // 16 字节 → 32 位十六进制字符
    const plain = PLATFORM_KEY_PREFIX + random;
    return {
      plain,
      hash: this.sha256(plain),
      prefix: plain.slice(0, DISPLAY_PREFIX_LEN),
    };
  }

  /**
   * 生成厂商 Key 的脱敏展示前缀（只露前若干位，绝不返回完整 Key）
   */
  maskPrefix(plain: string, len = DISPLAY_PREFIX_LEN): string {
    if (!plain) {
      return '';
    }
    return String(plain).slice(0, len);
  }
}
