export class ApiResponse {
  static success(data = null, message = 'Success') {
    return {
      success: true,
      message,
      data,
    }
  }

  static send(res, data = null, message = 'Success', statusCode = 200) {
    return res.status(statusCode).json(this.success(data, message))
  }
}

export function sendSuccess(
  res,
  data = null,
  message = 'Success',
  statusCode = 200,
) {
  return ApiResponse.send(res, data, message, statusCode)
}
