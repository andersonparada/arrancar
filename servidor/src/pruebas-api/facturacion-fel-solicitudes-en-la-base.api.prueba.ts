import { beforeAll, describe, expect, it } from 'vitest';
import { fincaDePractica, solicitudAMano, type FincaDePractica } from './facturacion-fel.soporte.js';
import { enTransaccionQueSeDeshace } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let finca: FincaDePractica;
let ajena: FincaDePractica;

beforeAll(async () => {
  finca = await fincaDePractica(entorno, { usuario: 'felbase', nit: '1234567-9' });
  ajena = await fincaDePractica(entorno, { usuario: 'felajena', nit: '7654321-8' });
});

type Sentencia = { sql: string; parametros?: unknown[] };

/** Corre las sentencias como la aplicación, en la empresa dada, y dice la restricción o el código que rechazó. */
async function rechazo(sentencias: Sentencia[], empresaId = finca.empresaId): Promise<string | null> {
  try {
    await enTransaccionQueSeDeshace({}, async (conexion) => {
      await conexion.query(`select set_config('app.empresa_id', $1, true)`, [empresaId]);
      for (const { sql, parametros } of sentencias) await conexion.query(sql, parametros);
    });
    return null;
  } catch (error) {
    const { constraint, code } = error as { constraint?: string; code?: string };
    return constraint ?? code ?? 'error';
  }
}

const aEstado = (id: string, estado: string, mas = '') => ({
  sql: `update facturacion_fel.solicitudes set estado = '${estado}'${mas} where id = $1`,
  parametros: [id],
});

describe('solicitudes en la base', () => {
  it('nace pendiente y solo pasa por las transiciones del diseño', async () => {
    const una = solicitudAMano(finca);
    const camino = [una, aEstado(una.id, 'enviando'), aEstado(una.id, 'incierta')];

    expect(await rechazo(camino)).toBeNull();
    expect(await rechazo([solicitudAMano(finca, { estado: 'recibida' })])).toBe('23514');
    for (const prohibido of ['recibida', 'certificada', 'incierta', 'en_revision']) {
      expect(await rechazo([una, aEstado(una.id, prohibido)])).toBe('23514');
    }
    expect(await rechazo([...camino, aEstado(una.id, 'pendiente')])).toBe('23514');
    expect(await rechazo([...camino, aEstado(una.id, 'cancelada')])).toBe('23514');
  });

  it('con autorización ya no vuelve a enviarse, ni la autorización cambia', async () => {
    const una = solicitudAMano(finca);
    const autorizacion = ", autorizacion = '9f8a6b5c-1d2e-4f3a-9b8c-7d6e5f4a3b2c'";
    const recibida = [una, aEstado(una.id, 'enviando'), aEstado(una.id, 'recibida', autorizacion)];

    expect(await rechazo(recibida)).toBeNull();
    expect(await rechazo([...recibida, aEstado(una.id, 'enviando')])).toBe('23514');
    expect(await rechazo([...recibida, aEstado(una.id, 'recibida', ', autorizacion = null')])).toBe('23514');
  });

  it('un documento no tiene dos solicitudes vivas; rechazada o cancelada, sí se puede otra', async () => {
    const primera = solicitudAMano(finca);
    const documento = { documento_dueno_id: primera.parametros[7] };

    expect(await rechazo([primera, solicitudAMano(finca, documento)])).toBe('solicitudes_viva_unica');
    const cancelada = [primera, aEstado(primera.id, 'cancelada')];
    expect(await rechazo([...cancelada, solicitudAMano(finca, documento)])).toBeNull();
  });

  it('un documento no sale por la conexión de pruebas ni una prueba por la de operación', async () => {
    const prueba = { clase: 'prueba', recurso_dueno: null, documento_dueno_id: null };

    expect(await rechazo([solicitudAMano(finca, prueba)])).toBe('solicitudes_conexion_fk');
  });

  it('no cambia lo pedido, no se borra y otra empresa no la ve', async () => {
    const una = solicitudAMano(finca);
    const cambiar = { sql: `update facturacion_fel.solicitudes set tipo_dte = 'FCAM' where id = $1` };
    const borrar = { sql: 'delete from facturacion_fel.solicitudes' };

    expect(await rechazo([una, { ...cambiar, parametros: [una.id] }])).toBe('42501');
    expect(await rechazo([borrar])).toBe('42501');
    expect(await rechazo([solicitudAMano(finca)], ajena.empresaId)).toBe('42501');
  });

  it('el contenido y las respuestas no se leen, y sin la toma no hay nada que leer', async () => {
    const una = solicitudAMano(finca);
    await enTransaccionQueSeDeshace({}, async (conexion) => {
      await conexion.query(`select set_config('app.empresa_id', $1, true)`, [finca.empresaId]);
      await conexion.query(una.sql, una.parametros);
      await conexion.query(
        `insert into facturacion_fel.contenidos_de_solicitud (solicitud_id, empresa_id, documento, xml_enviado, frases)
         values ($1, $2, '{}', '<a/>', '[]')`,
        [una.id, finca.empresaId],
      );
      const directo = await conexion.query('select * from facturacion_fel.contenidos_de_solicitud');
      const sinToma = await conexion.query('select * from facturacion_fel.leer_contenido($1, gen_random_uuid())', [
        una.id,
      ]);

      expect([directo.rowCount, sinToma.rowCount]).toEqual([0, 0]);
    });
  });
});
