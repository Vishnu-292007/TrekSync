import fs from "node:fs";
import verifyToken from "../../../../shared/utils/verifyToken.js";
import { fail, id } from "../validators/location.js";

export function createAuthenticator(publicKey = fs.readFileSync(
  new URL("../../../../shared/keys/public.pem", import.meta.url), "utf8"
)) {
  return token => {
    try {
      const decoded = verifyToken(token, publicKey);
      if (!Number.isFinite(decoded.exp)) throw new Error("Missing expiry");
      return { userId: id(decoded.userId), expiresAt: decoded.exp * 1000 };
    } catch {
      fail(401, "INVALID_TOKEN", "A valid access token is required");
    }
  };
}

export function requireAuth(authenticate) {
  return (req, res, next) => {
    const token = /^Bearer +(\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    req.userId = authenticate(token).userId;
    next();
  };
}
