import { Role } from '@prisma/client';

export interface JwtPayload {
  userId: string;
  role: Role;
  email: string;
}

// Augment Express's Request type so `req.user` is available and typed
// after the auth middleware runs, instead of using `any` at call sites.
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}
