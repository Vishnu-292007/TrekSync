
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import verifyToken from "../../../../shared/utils/verifyToken.js";

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);

const publicKeyPath = path.resolve(
    currentDirectory,
    "../../../../shared/keys/public.pem"
);

const publicKey = fs.readFileSync(publicKeyPath, "utf8");

const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Access token is required",
            data: null
        });
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Access token is required",
            data: null
        });
    }

    try {
        const decoded = verifyToken(token, publicKey);

        if (!Number.isFinite(decoded?.exp) || typeof decoded.userId !== "string" ||
            !/^[a-f0-9]{24}$/i.test(decoded.userId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid token payload",
                data: null
            });
        }

        req.userId = decoded.userId.toLowerCase();
        return next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token",
            data: null
        });
    }
};

export default authMiddleware;
