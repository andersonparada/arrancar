/** SOP-1c: ni siquiera con las variables a su gusto la aplicación deja que soporte confirme personas o marque avisos. */
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAlta, estrenar, type Alta } from './soporte/fin-del-alta.js';

const entorno = usarEntornoApi();
let alta: Alta;
let soporteId: string;

/** La sentencia como la correría la aplicación con ese usuario en la cuenta; devuelve el SQLSTATE o las filas. */
async function comoAplicacion(usuarioId: string, sql: string, parametros: unknown[]): Promise<unknown> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
  await conexion.connect();
  try {
    await conexion.query(`select set_config('app.usuario_id', $1, false), set_config('app.cuenta_id', $2, false)`, [
      usuarioId,
      alta.cuentaId,
    ]);
    return (await conexion.query(sql, parametros)).rowCount;
  } catch (error) {
    return (error as { code: string }).code;
  } finally {
    await conexion.end();
  }
}

beforeAll(async () => {
  alta = await darDeAlta(entorno, 'En la base', 'duenaenlabase');
  await estrenar(entorno, 'duenaenlabase');
  const [fila] = await comoPropietario<{ id: string }>('select id from core.usuarios where es_superacceso', []);
  soporteId = fila!.id;
});

describe('en la base', () => {
  it('soporte no anota que la empresa le puso contraseña a alguien', async () => {
    const anotar = 'insert into core.contrasenas_puestas_por_la_empresa (cuenta_id, usuario_id) values ($1, $2)';

    expect(await comoAplicacion(soporteId, anotar, [alta.cuentaId, alta.propietarioId])).toBe('42501');
    // Tampoco nadie por sí mismo.
    expect(await comoAplicacion(alta.propietarioId, anotar, [alta.cuentaId, alta.propietarioId])).toBe('42501');
  });

  it('soporte no marca ni borra el aviso de otro', async () => {
    const marcar = 'update core.avisos_de_la_cuenta set entendido_en = now() where cuenta_id = $1';

    expect(await comoAplicacion(soporteId, marcar, [alta.cuentaId])).toBe(0);
    expect(await comoAplicacion(soporteId, 'delete from core.avisos_de_la_cuenta', [])).toBe('42501');
    expect(await comoAplicacion(alta.propietarioId, marcar, [alta.cuentaId])).toBe(1);
  });
});
