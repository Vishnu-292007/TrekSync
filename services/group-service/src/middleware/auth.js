import jwt from "jsonwebtoken";
import fs from "node:fs";
import mongoose from "mongoose";

const publicKey = fs.readFileSync(
    process.env.JWT_PUBLIC_KEY_PATH?.trim() ||
        new URL("../../keys/public.pem", import.meta.url),
    "utf8"
);

const authMiddleware = (req, res, next) => {

    const authHeader = req.headers.authorization;

    if (typeof authHeader !== "string") {
        const error = new Error("Authorization header missing or invalid");
        error.statusCode = 401;
        return next(error);
    }

    const match = authHeader.match(/^Bearer +(\S+)$/i);

    if (!match) {
        const error = new Error("Invalid authorization format");
        error.statusCode = 401;
        return next(error);
    }

    const token = match[1];

    try {

        const decoded = jwt.verify(token, publicKey, {
            algorithms: ["RS256"]
        });

        if (
            !decoded ||
            typeof decoded !== "object" ||
            !Number.isFinite(decoded.exp) ||
            typeof decoded.userId !== "string" ||
            !mongoose.isObjectIdOrHexString(decoded.userId)
        ) {
            const error = new Error("Invalid token payload");
            error.statusCode = 401;
            return next(error);
        }

        req.userId = decoded.userId;

        return next();

    }
    catch (err) {

        const error = new Error("Invalid or expired token");
        error.statusCode = 401;
        return next(error);
    }
};

export default authMiddleware;
