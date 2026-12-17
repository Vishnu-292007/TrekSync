import jwt from 'jsonwebtoken';

const authMiddleware = (req,res,next)=>
{
    const authHeader=req.headers.authorization;
    if(!authHeader || !authHeader.startsWith('Bearer '))
    {
        const error = new Error("Authorization header missing or invalid");
        error.statusCode = 401;
        return next(error);
    }

    const token = authHeader.split(" ")[1];
    if(!token || authHeader.split(" ").length !== 2)
    {
        const error = new Error("Invalid token");
        error.statusCode = 401;
        return next(error);
    }

    const publicKey = process.env.JWT_PUBLIC_KEY;
    const issuer = process.env.JWT_ISSUER;
    const audience = process.env.JWT_AUDIENCE;

    if (!publicKey || !issuer || !audience) {
        const error = new Error("JWT configuration missing");
        error.statusCode = 500;
        return next(error);
    }

};