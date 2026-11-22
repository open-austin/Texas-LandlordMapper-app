function requireValues(env, names) {
  const missing = names.filter((name) => !env[name]?.trim());
  if (missing.length) {
    throw new Error(`Database configuration is missing: ${missing.join(', ')}`);
  }
}

export function loadConfig(env = process.env) {
  let database;

  if (env.DATABASE_URL?.trim()) {
    database = { connectionString: env.DATABASE_URL.trim() };
  } else {
    const names = [
      'INSTANCE_CONNECTION_NAME',
      'DB_NAME',
      'DB_USER',
      'DB_PASSWORD',
    ];
    requireValues(env, names);
    database = {
      host: `/cloudsql/${env.INSTANCE_CONNECTION_NAME.trim()}`,
      database: env.DB_NAME.trim(),
      user: env.DB_USER.trim(),
      password: env.DB_PASSWORD,
    };
  }

  return {
    port: Number(env.PORT || 8080),
    allowedOrigins: (env.ALLOWED_ORIGINS || 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    database,
  };
}
