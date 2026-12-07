/**
 * 极简内存 ORM 测试替身：仅实现本需求服务实际用到的 TypeORM 接口子集，
 * 用于在无 MySQL/Redis 的环境下跑通「真实服务代码 + 真实 BigInt 记账」的端到端链路。
 * 支持：repo.findOne / find / insert / save / update(criteria|id) / createQueryBuilder().update().set().where().execute()
 *      manager.insert / findOne / getRepository / transaction
 * 新增：唯一键（idemKey / voucherNo / orderNo / accountNo）冲突抛 ER_DUP_ENTRY，用于验证幂等。
 */
type Row = Record<string, any>;

const UNIQUE_FIELDS: Record<string, string[]> = {
  PayIdempotencyEntity: ['idemKey'],
  PayVoucherEntity: ['voucherNo'],
  PayOrderEntity: ['orderNo'],
  PayAccountEntity: ['accountNo']
};

function matchWhere(row: Row, where: Row = {}): boolean {
  return Object.keys(where).every(k => {
    const v = where[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      // 支持 TypeORM 操作符对象（本需求未用，容错处理）
      return true;
    }
    return String(row[k]) === String(v);
  });
}

function applySet(row: Row, set: Row) {
  for (const key of Object.keys(set)) {
    const val = set[key];
    if (typeof val === 'function') {
      const expr = String(val());
      const m = /^(\w+)\s*([+\-])\s*(\d+)$/.exec(expr);
      if (m) {
        const [, , op, num] = m;
        const cur = BigInt(String(row[key] ?? '0'));
        const n = BigInt(num);
        row[key] = (op === '+' ? cur + n : cur - n).toString();
      }
      continue;
    }
    row[key] = val;
  }
}

export function createFakeOrm() {
  const stores = new Map<string, Map<number, Row>>();
  const seq = new Map<string, number>();

  const storeOf = (entity: any): Map<number, Row> => {
    const key = entity.name || String(entity);
    if (!stores.has(key)) stores.set(key, new Map());
    return stores.get(key)!;
  };

  const nextId = (entity: any): number => {
    const key = entity.name || String(entity);
    const n = (seq.get(key) || 0) + 1;
    seq.set(key, n);
    return n;
  };

  const checkUnique = (entity: any, row: Row, excludeId?: number) => {
    const fields = UNIQUE_FIELDS[entity.name] || [];
    if (!fields.length) return;
    const store = storeOf(entity);
    for (const r of store.values()) {
      if (excludeId != null && r.id === excludeId) continue;
      if (fields.every(f => String(r[f]) === String(row[f]))) {
        const err: any = new Error(`Duplicate entry for ${fields.join(',')}`);
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
    }
  };

  const repo = (entity: any) => ({
    async findOne(opts: any = {}) {
      const store = storeOf(entity);
      for (const r of store.values()) {
        if (matchWhere(r, opts.where)) return { ...r };
      }
      return null;
    },
    async find(opts: any = {}) {
      const store = storeOf(entity);
      return [...store.values()].filter(r => matchWhere(r, opts.where)).map(r => ({ ...r }));
    },
    async insert(values: Row | Row[]) {
      const list = Array.isArray(values) ? values : [values];
      const identifiers: Array<{ id: number }> = [];
      for (const v of list) {
        const row: Row = { ...v };
        if (row.id == null) row.id = nextId(entity);
        checkUnique(entity, row);
        storeOf(entity).set(row.id, row);
        identifiers.push({ id: row.id });
      }
      return { identifiers };
    },
    async save(values: Row) {
      const row: Row = { ...values };
      if (row.id == null) {
        row.id = nextId(entity);
        checkUnique(entity, row);
        storeOf(entity).set(row.id, row);
      } else {
        const cur = storeOf(entity).get(row.id) || {};
        const merged = { ...cur, ...row };
        storeOf(entity).set(row.id, merged);
        Object.assign(row, merged);
      }
      return { ...row };
    },
    async update(criteria: any, partial: Row) {
      const store = storeOf(entity);
      let affected = 0;
      for (const [id, r] of store) {
        const hit =
          typeof criteria === 'object' ? matchWhere(r, criteria) : Number(criteria) === Number(id);
        if (hit) {
          applySet(r, partial);
          affected++;
        }
      }
      return { affected };
    }
  });

  const manager = {
    async insert(entity: any, values: Row) {
      return repo(entity).insert(values);
    },
    async findOne(entity: any, opts: any) {
      return repo(entity).findOne(opts);
    },
    getRepository: (entity: any) => repo(entity),
    createQueryBuilder() {
      const state: any = { entity: null, set: {}, wheres: [] as Array<[string, Row]> };
      const qb: any = {
        update(entity: any) {
          state.entity = entity;
          return qb;
        },
        set(obj: Row) {
          state.set = obj;
          return qb;
        },
        where(sql: string, params: Row = {}) {
          state.wheres.push([sql, params]);
          return qb;
        },
        andWhere(sql: string, params: Row = {}) {
          state.wheres.push([sql, params]);
          return qb;
        },
        async execute() {
          const store = storeOf(state.entity);
          let affected = 0;
          for (const r of store.values()) {
            let ok = true;
            for (const [sql, params] of state.wheres) {
              for (const clause of sql.split(/\s+AND\s+/i)) {
                const m = /^(\w+)\s*(>=|<=|=|>|<)\s*:(\w+)$/.exec(clause.trim());
                if (!m) continue;
                const [, field, op, pname] = m;
                const a = BigInt(String(r[field] ?? '0'));
                const b = BigInt(String(params[pname] ?? '0'));
                if (op === '>=' && !(a >= b)) ok = false;
                if (op === '>' && !(a > b)) ok = false;
                if (op === '<=' && !(a <= b)) ok = false;
                if (op === '<' && !(a < b)) ok = false;
                if (op === '=' && a !== b) ok = false;
              }
            }
            if (ok) {
              applySet(r, state.set);
              affected++;
            }
          }
          return { affected };
        }
      };
      return qb;
    }
  };

  const snapshot = () => {
    const copy = new Map<string, Map<number, Row>>();
    for (const [k, m] of stores) {
      const nm = new Map<number, Row>();
      for (const [id, r] of m) nm.set(id, { ...r });
      copy.set(k, nm);
    }
    return { copy, seqCopy: new Map(seq) };
  };

  const restore = (snap: ReturnType<typeof snapshot>) => {
    stores.clear();
    for (const [k, m] of snap.copy) stores.set(k, m);
    seq.clear();
    for (const [k, v] of snap.seqCopy) seq.set(k, v);
  };

  const ds = {
    manager,
    async transaction(fn: (m: any) => Promise<any>) {
      const snap = snapshot();
      try {
        return await fn(manager);
      } catch (e) {
        // 模拟事务回滚：失败时丢弃本次所有写入
        restore(snap);
        throw e;
      }
    },
    getRepository: (entity: any) => repo(entity)
  };

  return {
    ds,
    repo,
    all(entity: any): Row[] {
      return [...storeOf(entity).values()].map(r => ({ ...r }));
    },
    clear() {
      stores.clear();
      seq.clear();
    }
  };
}
