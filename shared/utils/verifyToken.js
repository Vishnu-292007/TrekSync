import jwt from "jsonwebtoken";

const verifyToken = (token, publicKey) => {
  return jwt.verify(token, publicKey, {
    algorithms: ["RS256"],
  });
};

export default verifyToken;