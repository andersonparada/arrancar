/**
 * PL-EMB-1, paso 2 (§43.4 y §43.10): lo que la base exige a un embargo por debajo de los casos de uso: su fila en
 * `ordenes_de_embargo` y, si queda antes que otra orden, la solicitud de `alta_anterior`.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoUsuario, type Sql } from './soporte/transaccion-de-embargos.js';
import { empresasDeOficio, filaDeLaOrden } from './planilla-embargos-oficio.soporte.js';
import type { EmpresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';

const nuevaEmpresa = empresasDeOficio(usarEntornoApi(), 'Candados');
let empresa: EmpresaParaEmbargos;
let existente: string;
let usuarioId: string;

beforeAll(async () => {
  empresa = await nuevaEmpresa();
  existente = (await empresa.registrar({ fechaDeNotificacion: '2026-02-20' })).id;
  usuarioId = (await filaDeLaOrden(existente)).creado_por as string;
});

const como = <T>(operacion: (sql: Sql) => Promise<T>) => comoUsuario({ cuenta: empresa.cuenta, usuarioId }, operacion);

/** Copia una fila de la orden que ya existe, con los cambios dados; la autoría la ponen los disparadores. */
const copiar = (sql: Sql, origen: { tabla: string; llave: string }, cambios: Record<string, unknown>) =>
  sql(
    `insert into planilla.${origen.tabla}
     select (jsonb_populate_record(t, $2::jsonb)).* from planilla.${origen.tabla} t where t.${origen.llave} = $1`,
    [existente, JSON.stringify(cambios)],
  );

const otroEmbargo = (sql: Sql, id: string, cambios: Record<string, unknown> = {}) =>
  copiar(sql, { tabla: 'descuentos_programados', llave: 'id' }, { id, expediente: '9', ...cambios });

describe('los candados del alta de un embargo', () => {
  it('sin su fila no entra', async () => {
    await expect(como((sql) => otroEmbargo(sql, randomUUID()))).rejects.toThrow(/embargo_sin_orden/);
  });

  it('con fecha anterior a otra orden y sin solicitud no entra', async () => {
    const id = randomUUID();

    await expect(
      como(async (sql) => {
        await otroEmbargo(sql, id, { fecha_de_notificacion: '2026-02-10' });
        await copiar(
          sql,
          { tabla: 'ordenes_de_embargo', llave: 'descuento_id' },
          {
            id: randomUUID(),
            descuento_id: id,
            referencia: 'EMB-0000000A',
          },
        );
      }),
    ).rejects.toThrow(/alta_anterior_sin_solicitar/);
  });

  it('una orden completa no vuelve a quedar sin completar', async () => {
    await expect(
      como((sql) =>
        sql('update planilla.ordenes_de_embargo set por_completar = true where descuento_id = $1', [existente]),
      ),
    ).rejects.toThrow(/orden_incompleta/);
  });
});
