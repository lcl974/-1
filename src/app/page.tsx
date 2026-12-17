import Link from "next/link";

const features = [
  {
    title: "运输调度",
    desc: "订单、司机、车辆、路线在一张图上。派单不再靠微信群和 Excel。",
    icon: (
      <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 19a2 2 0 100-4 2 2 0 000 4zM18 19a2 2 0 100-4 2 2 0 000 4z" />
    ),
  },
  {
    title: "仓储管理",
    desc: "库位、库存、出入库、盘点。货在哪、还有多少，随时查得到。",
    icon: <path d="M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9" />,
  },
  {
    title: "计费结算",
    desc: "运价规则、账单、对账、发票。月底不用再熬夜核 Excel。",
    icon: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3" />,
  },
];

const milestones = [
  { name: "M0 开工", state: "done" },
  { name: "M1 地基", state: "doing" },
  { name: "M2 主数据", state: "todo" },
  { name: "M3 订单", state: "todo" },
];

export default function Home() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-indigo-500/20 blur-[120px]"
      />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-sky-500 text-sm font-bold text-slate-950">
            运
          </div>
          <span className="text-lg font-semibold tracking-tight">
            运策 <span className="text-slate-400">YunCe</span>
          </span>
        </div>
        <nav className="flex items-center gap-6 text-sm text-slate-400">
          <a className="hover:text-slate-100" href="#features">
            功能
          </a>
          <a className="hover:text-slate-100" href="#status">
            进度
          </a>
          <Link
            className="rounded-lg border border-slate-700 px-4 py-1.5 text-slate-200 hover:border-slate-500 hover:text-white"
            href="/login"
          >
            登录
          </Link>
        </nav>
      </header>

      <main className="relative mx-auto max-w-6xl px-6">
        <section className="py-24 text-center sm:py-32">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/60 px-4 py-1.5 text-xs text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            正在开发中 · M1 地基阶段
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
            一体化
            <span className="bg-gradient-to-r from-indigo-300 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
              物流操作系统
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            运输、仓储、结算在同一个系统里，数据互通。
            <br className="hidden sm:block" />
            不再用三套软件加一堆 Excel 拼起来。
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link
              className="rounded-xl bg-slate-100 px-6 py-3 text-sm font-medium text-slate-950 transition hover:bg-white"
              href="/console"
            >
              进入控制台
            </Link>
            <a
              className="rounded-xl border border-slate-700 px-6 py-3 text-sm text-slate-300 transition hover:border-slate-500 hover:text-white"
              href="#features"
            >
              看看能做什么
            </a>
          </div>
          <p className="mt-5 text-xs text-slate-500">
            第一次来？{" "}
            <Link className="text-indigo-300 hover:text-indigo-200" href="/register">
              创建一个公司 →
            </Link>
          </p>
        </section>

        <section id="features" className="grid gap-4 pb-20 sm:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 transition hover:border-slate-700"
            >
              <svg
                className="mb-4 h-7 w-7 text-indigo-300"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
              >
                {f.icon}
              </svg>
              <h2 className="text-base font-medium">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {f.desc}
              </p>
            </div>
          ))}
        </section>

        <section id="status" className="pb-24">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-sm font-medium text-slate-300">开发进度</h2>
              <span className="text-xs text-slate-500">每完成一个里程碑更新</span>
            </div>
            <ol className="grid gap-3 sm:grid-cols-4">
              {milestones.map((m) => (
                <li
                  key={m.name}
                  className="flex items-center gap-3 rounded-xl border border-slate-800/80 px-4 py-3 text-sm"
                >
                  <span
                    className={
                      m.state === "done"
                        ? "h-2 w-2 rounded-full bg-emerald-400"
                        : m.state === "doing"
                          ? "h-2 w-2 rounded-full bg-amber-400"
                          : "h-2 w-2 rounded-full bg-slate-600"
                    }
                  />
                  <span
                    className={
                      m.state === "todo" ? "text-slate-500" : "text-slate-200"
                    }
                  >
                    {m.name}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="relative border-t border-slate-900 py-6 text-center text-xs text-slate-600">
        运策 YunCe · 独立开发中
      </footer>
    </div>
  );
}
