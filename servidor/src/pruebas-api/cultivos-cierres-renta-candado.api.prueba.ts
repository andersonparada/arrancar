/**
 * CU-5de: cerrar un ciclo toma el candado de las rentas de sus contratos, así que no se cruza con quien cambia o anula
 * uno de ellos sin ver el ajuste que se está guardando.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CONTRATOS } from './soporte/escenario-de-contratos.js';
import { armarRentaAlCerrar, PORCENTAJE, type RentaAlCerrar } from './soporte/escenario-de-renta-al-cerrar.js';

const entorno = usarEntornoApi();
let r: RentaAlCerrar;
let cultivoId = '';

beforeAll(async () => {
  r = await armarRentaAlCerrar(entorno, 'rentacandado');
  cultivoId = await r.cultivoCon('Milpa', [{ codigo: 'MAIZ' }]);
  await r.fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
});

afterAll(() => r.restablecer());

const sembrar = () => r.sembrar({ cultivoId, cosechas: [['MAIZ', '50']], pactado: 'MAIZ' });

/** Una transacción del propietario que retiene lo que tome hasta `confirmar`. */
async function retener(consultas: [string, unknown[]][]) {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  await conexion.query('begin');
  for (const [sql, parametros] of consultas) await conexion.query(sql, parametros);
  return async () => {
    await conexion.query('commit');
    await conexion.end();
  };
}

/** Cuántas transacciones esperan el candado de las rentas del contrato. */
async function enEspera(contratoId: string): Promise<number> {
  const [fila] = await comoPropietario<{ n: number }>(
    `select count(*)::int as n from pg_locks l
       join pg_database d on d.oid = l.database and d.datname = current_database()
      where l.locktype = 'advisory' and not l.granted
        and ((l.classid::bigint << 32) | l.objid::bigint) = hashtext('renta-del-contrato:' || $1::text)`,
    [contratoId],
  );
  return fila!.n;
}

/** Cuántas transacciones esperan escribir en la tabla de los ajustes del cierre. */
async function esperandoLosAjustes(): Promise<number> {
  const [fila] = await comoPropietario<{ n: number }>(
    `select count(*)::int as n from pg_locks
      where relation = 'cultivos.ajustes_de_renta_al_cerrar'::regclass and not granted`,
    [],
  );
  return fila!.n;
}

const espera = { timeout: 15_000 };

describe('cerrar mientras se toca el contrato', () => {
  it('espera a quien lo está cambiando y calcula con lo que dejó', async () => {
    const { cicloId, contratoId } = await sembrar();
    const confirmar = await retener([
      ['select pg_advisory_xact_lock(hashtext($1))', [`renta-del-contrato:${contratoId}`]],
      ['update parcelas.contratos set porcentaje_de_cosecha = 30 where id = $1', [contratoId]],
    ]);
    let terminado = false;
    const cierre = r.cerrar(cicloId).then((respuesta) => {
      terminado = true;
      return respuesta;
    });
    try {
      await expect.poll(() => enEspera(contratoId), espera).toBe(1);
      expect(terminado).toBe(false);
    } finally {
      await confirmar();
    }

    const respuesta = await cierre;

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.cierre.ajustesDeRenta).toMatchObject([r.delArticulo('MAIZ', '15.0000')]);
  });

  it('quien lo anula a la vez espera al cierre y nunca queda anulado con renta', async () => {
    const { cicloId, contratoId } = await sembrar();
    // Detiene al cierre justo al guardar su ajuste, ya con los contratos leídos.
    const confirmar = await retener([['lock table cultivos.ajustes_de_renta_al_cerrar in exclusive mode', []]]);
    const cierre = r.cerrar(cicloId);
    let anulacion: ReturnType<typeof r.cerrar> | undefined;
    try {
      await expect.poll(esperandoLosAjustes, espera).toBe(1);
      anulacion = r.propietario.post(`${RUTA_DE_CONTRATOS}/${contratoId}/anular`, { motivo: 'Error' });
      void anulacion.then(() => undefined);
      await expect.poll(() => enEspera(contratoId), espera).toBe(1);
    } finally {
      await confirmar();
    }

    const [cerrado, anulado] = await Promise.all([cierre, anulacion!]);
    const [quedo] = await comoPropietario<{ estado: string; ajustes: number }>(
      `select c.estado, count(a.contrato_id)::int as ajustes from parcelas.contratos c
         left join cultivos.ajustes_de_renta_al_cerrar a on a.contrato_id = c.id
        where c.id = $1 group by c.estado`,
      [contratoId],
    );

    // Pueden cruzarse en la base: una de las dos se rechaza, nunca pasan ambas.
    const respuestas = JSON.stringify([cerrado.cuerpo, anulado.cuerpo]);
    expect(
      [cerrado.estado, anulado.estado].filter((estado) => estado < 300),
      respuestas,
    ).toHaveLength(1);
    expect(quedo!.estado === 'anulado' && quedo!.ajustes > 0, respuestas).toBe(false);
  });
});
