/**
 * CUADRE-12: anular una rebaja de compra con la siembra cerrada no deja materia prima distinta del kardex. Los Q12.00 que
 * se habían visto eran de una rebaja vigente fechada antes que su nota de crédito: su partida lleva la fecha de la nota
 * (decisión del 2026-12-24, `diseno-contabilidad.md`), y la diferencia es de corte, solo entre las dos fechas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarRecalculosContables } from './soporte/escenario-de-recalculos-contables.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarRecalculosContables>>;

beforeAll(async () => {
  e = await armarRecalculosContables(entorno, 'cuadrerebaja');
});

/** Una siembra cerrada con un insumo aplicado. */
async function siembraCerrada() {
  const { cicloId } = await e.nuevoCiclo();
  const insumo = await e.insumo();
  await e.aplicar(cicloId, insumo.articuloId);
  await e.cerrar(cicloId);
  return insumo;
}

/** Lo que el mayor de materia prima tiene de más sobre el kardex en esa fecha, en centavos. */
async function deMas(fecha: string): Promise<number> {
  const [fila] = await comoPropietario<{ centavos: string }>(
    `select (coalesce((select sum(round((l.debe - l.haber) * 100)) from contabilidad.lineas_de_partida l
                join contabilidad.partidas p on p.id = l.partida_id
               where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $3::date), 0)
           - coalesce((select sum(round(saldo_valor * 100)) from (
                select distinct on (articulo_id) saldo_valor from inventarios.movimientos
                 where empresa_id = $2 and vigente and fecha <= $3::date and tipo_de_inventario = 'materia_prima'
                 order by articulo_id, fecha desc, orden_del_dia desc, secuencia desc) ultimo), 0))::bigint::text
       as centavos`,
    [e.cuentas.materia, e.h.e.cuenta.empresaId, fecha],
  );
  return Number(fila!.centavos);
}

describe('una rebaja sobre una siembra cerrada', () => {
  it('con la fecha de su nota, registrarla y anularla cuadra en todas las fechas', async () => {
    const insumo = await siembraCerrada();
    const id = await e.rebaja(insumo.facturaId, '20.00', 0);
    await e.exigirCuadres();

    await e.anularRebaja(id);

    await e.exigirCuadres();
  });

  it('fechada antes que su nota difiere solo hasta la fecha de la nota, y anulada ya no difiere', async () => {
    const insumo = await siembraCerrada();
    const id = await e.rebaja(insumo.facturaId, '20.00');

    expect(await deMas(e.haceDias(3))).toBe(1_200);
    expect(await deMas(e.haceDias(0))).toBe(0);

    await e.anularRebaja(id);

    await e.exigirCuadres();
  });
});
