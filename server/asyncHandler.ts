// server/asyncHandler.ts

import type { Request, Response, NextFunction, RequestHandler } from 'express';

// async ハンドラの例外を Express のエラー処理（index.ts 末尾）に渡す。
// Express 4 は async 関数の reject を自動では拾わないため、これで包む。
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): RequestHandler => (req, res, next) => {
  fn(req, res, next).catch(next);
};
