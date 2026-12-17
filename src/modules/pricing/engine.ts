// 计价引擎：给定一组规则 + 订单的重量 / 距离，算出运费（单位「分」）。
// 纯函数，不碰数据库、不依赖框架，可以单独跑着验证。

export type PricingRule = {
  id: string;
  name: string;
  type: string; // weight | distance | flat
  baseFeeCents: number; // 起步价
  unitRateCents: number; // 每公斤 / 每公里单价
  freeKg: number | null; // 免费重量（只对 weight 规则有意义）
  note: string | null;
  isActive: boolean;
};

export type PricingInput = {
  cargoWeightKg: number | null;
  distanceKm: number | null; // 没有坐标时就是 null
};

export type QuoteResult = {
  ruleId: string;
  ruleName: string;
  ruleType: string;
  totalCents: number;
  breakdown: string[];
};

// 单条规则算价
export function priceWithRule(rule: PricingRule, input: PricingInput): QuoteResult | null {
  const breakdown: string[] = [];
  let total = rule.baseFeeCents;

  if (rule.type === "flat") {
    breakdown.push(`固定价 ¥${(rule.baseFeeCents / 100).toFixed(2)}`);
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      ruleType: rule.type,
      totalCents: total,
      breakdown,
    };
  }

  if (rule.type === "weight") {
    const kg = input.cargoWeightKg ?? 0;
    const free = rule.freeKg ?? 0;
    const billable = Math.max(0, kg - free);
    total = rule.baseFeeCents + billable * rule.unitRateCents;
    breakdown.push(`起步价 ¥${(rule.baseFeeCents / 100).toFixed(2)}`);
    if (billable > 0) {
      breakdown.push(
        `重量 ${kg}kg（减免费 ${free}kg）× ¥${(rule.unitRateCents / 100).toFixed(2)}/kg = ¥${((billable * rule.unitRateCents) / 100).toFixed(2)}`,
      );
    } else {
      breakdown.push(`重量 ${kg}kg 在免费额度内`);
    }
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      ruleType: rule.type,
      totalCents: total,
      breakdown,
    };
  }

  if (rule.type === "distance") {
    const km = input.distanceKm;
    if (km == null) return null; // 没有距离就没法按距离算
    total = rule.baseFeeCents + Math.round(km * rule.unitRateCents);
    breakdown.push(`起步价 ¥${(rule.baseFeeCents / 100).toFixed(2)}`);
    breakdown.push(
      `距离 ${km}km × ¥${(rule.unitRateCents / 100).toFixed(2)}/km = ¥${((km * rule.unitRateCents) / 100).toFixed(2)}`,
    );
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      ruleType: rule.type,
      totalCents: total,
      breakdown,
    };
  }

  return null;
}

// 一键算价：取所有能算出来的规则的报价；同时给一个「推荐价」= 能算出来的报价的平均值（取整到元）
export function quoteAll(rules: PricingRule[], input: PricingInput) {
  const quotes = rules
    .filter((r) => r.isActive)
    .map((r) => priceWithRule(r, input))
    .filter((q): q is QuoteResult => q !== null);

  const recommendedCents =
    quotes.length === 0
      ? null
      : Math.round(
          quotes.reduce((sum, q) => sum + q.totalCents, 0) / quotes.length / 100, // 平均（分）
        ) * 100; // 取整到元

  return { quotes, recommendedCents };
}
