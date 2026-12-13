import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import jwt from "jsonwebtoken";
const derive = promisify(scrypt);

export async function hash(password) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(password, salt, 64)).toString("hex");
}
export async function matches(password, stored) {
  const [salt, key] = stored.split(":");
  return timingSafeEqual(
    await derive(password, salt, 64),
    Buffer.from(key, "hex"),
  );
}

export function authentication(secret) {
  return {
    sign: (username, role) =>
      jwt.sign({ username, role }, secret, { expiresIn: "8h" }),
    guard: (role) => (req, res, next) => {
      const header = req.get("authorization") || "";
      try {
        if (!header.startsWith("Bearer ")) throw Error();
        req.user = jwt.verify(header.slice(7), secret, {
          algorithms: ["HS256"],
        });
      } catch {
        return res.status(401).json({ error: "Please sign in again." });
      }
      if (role && req.user.role !== role)
        return res.status(403).json({ error: "Access denied." });
      next();
    },
  };
}
