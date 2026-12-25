/**
 * CU-CT-d, los ejemplos del dictamen del contador: 10 sacos de urea a Q250.00 y una aplicación de 4 que no ocurrió. Con
 * enero abierto los tres libros se revierten el mismo día; con enero cerrado no se toca nada hasta reabrirlo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, reabrirMes } from './soporte/escenario-de-cierre-mensual.js';
import { entrada } from './soporte/escenario-de-kardex.js';
import { armarProduccionContable } from './soporte/escenario-de-produccion-contable.js';

const APLICACIONES = '/api/cultivos/aplicaciones';
const CORTES = ['2026-01-31', '2026-02-28', '2026-03-12'];
const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarProduccionContable>>;

beforeAll(async () => {
  e = await armarProduccionContable(entorno, 'ejemplosdelcontador');
});

const MAYOR = `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as centavos
   from contabilidad.lineas_de_partida l
   join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
  where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $2::date`;

/** Inventario y «en proceso» del mayor a cada corte, en centavos. */
async function cortes(): Promise<number[][]> {
  const saldo = async (cuentaId: string, fecha: string) =>
    Number((await comoPropietario<{ centavos: string }>(MAYOR, [cuentaId, fecha]))[0]!.centavos);
  return Promise.all(
    CORTES.map((fecha) => Promise.all([saldo(e.cuentas.materia, fecha), saldo(e.cuentas.enProceso, fecha)])),
  );
}

/** Los 10 sacos (Q2,500.00) del 5 de enero y la aplicación de 4 (Q1,000.00) del 15. */
async function aplicarUrea() {
  const ureaId = await crearArticuloDe(e.e.cuenta, e.referencias, { tipoDeInventario: 'materia_prima' });
  const compra = await entrada(e.propietario, {
    ...{ bodegaId: e.bodegaId, fecha: '2026-01-05' },
    renglones: [{ articuloId: ureaId, cantidad: '10', costoTotal: '2500.00' }],
  });
  expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
  const antes = await cortes();
  const cicloId = await e.nuevoCiclo();
  const aplicada = await e.propietario.post(APLICACIONES, {
    ...{ cicloId, fecha: '2026-01-15', bodegaId: e.bodegaId, rubroId: e.rubroId },
    renglones: [{ articuloId: ureaId, cantidad: '4' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return { antes, cicloId, aplicacionId: aplicada.cuerpo.id as string };
}

/** Lo que hay anotado en el kardex, el auxiliar del ciclo y las partidas. */
async function libros(): Promise<unknown> {
  const [fila] = await comoPropietario(
    `select (select count(*) from inventarios.movimientos where empresa_id = $1 and vigente)::int as kardex,
            (select coalesce(sum(monto), 0) from cultivos.costos_del_ciclo where empresa_id = $1)::text as auxiliar,
            (select count(*) from contabilidad.partidas where empresa_id = $1)::int as partidas`,
    [e.e.cuenta.empresaId],
  );
  return fila;
}

/** Con la aplicación anulada, cada corte queda como antes de aplicar y el auxiliar del ciclo en cero. */
async function exigirComoAntes({ antes, cicloId }: { antes: number[][]; cicloId: string }) {
  const despues = await cortes();
  expect(despues).toEqual(antes);
  const [auxiliar] = await comoPropietario<{ total: string }>(
    'select coalesce(sum(monto), 0)::numeric(14,2)::text as total from cultivos.costos_del_ciclo where ciclo_id = $1',
    [cicloId],
  );
  expect(auxiliar!.total).toBe('0.00');
}

describe('anular una aplicación que no ocurrió', () => {
  it('con enero abierto, al 31 de enero, 28 de febrero y 12 de marzo no queda nada de ella', async () => {
    const urea = await aplicarUrea();

    await e.anular(`${APLICACIONES}/${urea.aplicacionId}`);

    await exigirComoAntes(urea);
  });

  it('con enero cerrado se rechaza sin tocar nada ni ofrecer un ajuste; reabierto, cuadra al cerrarlo', async () => {
    const urea = await aplicarUrea();
    const cierre = await cerrarMes(e.propietario, 1, { motivo: 'Cifras de la prueba' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    const antes = await libros();

    const rechazo = await e.propietario.post(`${APLICACIONES}/${urea.aplicacionId}/anular`, { motivo: 'No ocurrió' });

    expect(rechazo.cuerpo.error).toMatchObject({
      codigo: 'mes_cerrado',
      mensaje:
        'Enero ya está cerrado en Contabilidad. Pida al contador que lo reabra para poder anular. ' +
        'Un ajuste de existencia no corrige el costo de la producción.',
    });
    expect(await libros()).toEqual(antes);

    expect((await reabrirMes(e.propietario, 1)).estado).toBe(200);
    await e.anular(`${APLICACIONES}/${urea.aplicacionId}`);
    const otraVez = await cerrarMes(e.propietario, 1, { motivo: 'Ya corregido' });
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(200);
    await exigirComoAntes(urea);
  });
});
