/**
 * PL-EMB-1, paso 5a: medir el saldo de una orden lee solo sus líneas y aguanta un pago de 5,000 renglones (R13), y una
 * planilla se anula antes del fin de su período sin que la cuenta del tercero parezca deudora.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { insertar } from './soporte/transaccion-de-embargos.js';
import { otraOrden } from './planilla-embargos-reintegro.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { clonarLineas, lineasLeidasAlMedir } from './planilla-retenciones-volumen.soporte.js';
import { como, filaDelPago, filasDeRenglones, prepararRetencion, quien } from './planilla-retenciones.soporte.js';
import type { Retencion } from './planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();

const devengoDe = async (base: Retencion) => {
  const [fila] = await comoPropietario<{ devengo: string; vispera: string }>(
    `select fecha_de_devengo::text as devengo, (fecha_de_devengo - 1)::text as vispera
       from planilla.planillas where id = $1`,
    [base.planillaId],
  );
  return fila!;
};

describe('anular antes del fin del período', () => {
  it('la reversa cuenta en el devengo, como en Contabilidad', async () => {
    const base = await prepararRetencion(entorno, 'Anulación temprana');
    const { devengo, vispera } = await devengoDe(base);
    const [minima] = await como(base, quien.una, (sql) =>
      sql('select planilla.fecha_minima_para_anular_planilla($1)::text as dia', [base.planillaId]),
    );

    const anulada = await base.aprobador.post(`${RUTA_DE_PLANILLAS}/${base.planillaId}/anular`, {
      motivo: 'Se calculó mal',
      fecha: vispera,
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(minima).toEqual({ dia: devengo });
  });
});

describe('con muchas líneas en la empresa', () => {
  let base: Retencion;

  beforeAll(async () => {
    base = await prepararRetencion(entorno, 'Volumen de retenciones');
    const ajena = await otraOrden(base);
    await clonarLineas(base.linea.id, { descuentoId: ajena.id, monto: '1.00', cuantas: 20_000 });
  }, 60_000);

  it('medir una orden no recorre las líneas de las demás', async () => {
    const leidas = await lineasLeidasAlMedir(base.cuenta.empresaId, base.embargoId);

    expect(leidas).toBeLessThan(100);
  });

  it('un pago de 5,000 renglones mide una vez y entra (R13)', async () => {
    const lineas = await clonarLineas(base.linea.id, { descuentoId: base.embargoId, monto: '0.01', cuantas: 5000 });
    const fila = await filaDelPago(base, '50.00');

    const pagados = await como(base, quien.tercera, async (sql) => {
      const { id } = await insertar<{ id: string }>(sql, 'pagos_de_retenciones', fila);
      const [modelo] = filasDeRenglones(base, id, [{ monto: '0.01' }]);
      const renglones = lineas.map((linea) => ({ ...modelo, linea_de_recibo_id: linea }));
      const columnas = Object.keys(modelo!).join(', ');
      const escritos = await sql(
        `insert into planilla.renglones_de_pago_de_retencion (${columnas})
          select ${columnas} from jsonb_populate_recordset(null::planilla.renglones_de_pago_de_retencion, $1::jsonb)
          returning id`,
        [JSON.stringify(renglones)],
      );
      const [{ leidas } = { leidas: '0' }] = await sql<{ leidas: string }>(
        `select coalesce(seq_tup_read, 0) + coalesce(idx_tup_fetch, 0) as leidas from pg_stat_xact_user_tables
          where schemaname = 'planilla' and relname = 'lineas_de_recibo'`,
      );
      return { escritos, leidas: Number(leidas) };
    });

    expect(pagados.escritos).toHaveLength(5000);
    // Medir una vez por renglón leería millones de líneas; una vez por descuento, unas pocas por línea.
    expect(pagados.leidas).toBeLessThan(200_000);
  }, 60_000);
});
