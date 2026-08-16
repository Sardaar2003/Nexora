export class AppError extends Error {
  public statusCode: number;
  public errorCode: string;
  public fields?: Record<string, string>;

  constructor(message: string, statusCode = 500, errorCode = 'INTERNAL_ERROR', fields?: Record<string, string>) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.fields = fields;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
