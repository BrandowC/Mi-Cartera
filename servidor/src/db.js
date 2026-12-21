/** Solo guarda cuentas. Las contraseñas y los códigos quedan cifrados. */

const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    correo TEXT NOT NULL UNIQUE,
    clave TEXT NOT NULL,
    nombre TEXT NOT NULL DEFAULT '',
    version INTEGER NOT NULL DEFAULT 0,
    creado TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS sesiones (
    huella TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    expira TIMESTAMPTZ NOT NULL
  );
  CREATE TABLE IF NOT EXISTS recuperaciones (
    usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    huella TEXT NOT NULL,
    expira TIMESTAMPTZ NOT NULL,
    intentos INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS ajustes_servidor (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS suscripciones (
    endpoint TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS avisos (
    endpoint TEXT NOT NULL REFERENCES suscripciones(endpoint) ON DELETE CASCADE,
    cuando TIMESTAMPTZ NOT NULL,
    titulo TEXT NOT NULL,
    cuerpo TEXT NOT NULL
  );
`;

/**
 * Con DATABASE_URL usa PostgreSQL (Neon). Sin ella, en desarrollo y pruebas usa
 * PGlite, un PostgreSQL que corre dentro de Node y guarda en una carpeta.
 * Devuelve { filas(sql, valores), cerrar() }.
 */
export async function abrirBase({ url, carpeta } = {}) {
  if (url) {
    const { default: pg } = await import('pg');
    // verify-full: la conexión va cifrada y además se comprueba que sea Neon de verdad.
    const direccion = url.replace(/sslmode=(prefer|require|verify-ca)/, 'sslmode=verify-full');
    const grupo = new pg.Pool({ connectionString: direccion, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 15_000 });
    // Neon cierra las conexiones que no se usan: eso no debe tumbar el servidor.
    grupo.on('error', (e) => console.error('Conexión con la base perdida:', e.message));
    await grupo.query(ESQUEMA);
    return {
      filas: async (sql, valores) => (await grupo.query(sql, valores)).rows,
      cerrar: () => grupo.end(),
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const local = new PGlite(carpeta);
  await local.exec(ESQUEMA);
  return {
    filas: async (sql, valores) => (await local.query(sql, valores)).rows,
    cerrar: () => local.close(),
  };
}
