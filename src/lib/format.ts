// 显示用的格式化小工具

// 数据库里存的是"分"，显示时转成"元"
export function formatMoney(cents: number | null | undefined): string {
  if (cents == null) return "—";
  return (
    "¥" +
    (cents / 100).toLocaleString("zh-CN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

// 固定按北京时间显示，服务器在哪个时区跑，显示结果都一样
export function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai",
  }).format(date);
}
