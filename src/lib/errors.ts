// 业务异常：Service 层发现"规则不允许"时抛它。
// Action 层捕获后，只把 message（给用户看的中文）返回给表单，不把数据库原始错误暴露出去。
export class AppError extends Error {
  constructor(
    public code: string, // 给程序看的错误码，如 "ORDER_NOT_FOUND"
    message: string, // 给用户看的中文，如 "订单不存在"
    public status = 400,
  ) {
    super(message);
    this.name = "AppError";
  }
}
