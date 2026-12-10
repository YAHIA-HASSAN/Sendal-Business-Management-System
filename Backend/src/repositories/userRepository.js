import { pool } from "../db/pool.js";

export const userRepository = {
  findByUsername(username) {
    return pool
      .query('SELECT * FROM "user" WHERE username=$1', [username])
      .then(({ rows }) => rows[0]);
  },
  findAdminByUsername(username) {
    return pool
      .query('SELECT * FROM "user" WHERE username=$1 AND role=$2', [
        username,
        "admin",
      ])
      .then(({ rows }) => rows[0]);
  },
};
