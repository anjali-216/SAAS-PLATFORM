export class ResponseUtil {
  static success(message: string, data?: any, meta?: any) {
    return { success: true, message, data: data ?? null, ...(meta ? { meta } : {}) };
  }
  static error(message: string, errors?: any[]) {
    return { success: false, message, errors: errors ?? [] };
  }
}
