/**
 * 金额（bigint）转换器：数据库里是 BIGINT，应用层始终以字符串参与 BigInt 运算，杜绝浮点精度丢失。
 * 读写都返回 string，禁止任何 parseFloat。
 */
export const payBigintTransformer = {
  to: (v: string | number | bigint) =>
    v === null || v === undefined ? v : String(v),
  from: (v: string | number | bigint) =>
    v === null || v === undefined ? v : String(v),
};
