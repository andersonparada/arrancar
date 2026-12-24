/**
 * CT-ORI-u: la contraria de lo que recogió la apertura se mide solo contra lo que había cuando llegó (CT-ORI-h), así que
 * regenerar su mes, o el de la nota como quedó, no toca un cambio de concepto posterior.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarBancosRecogidos,
  nota,
  type BancosRecogidos,
} from '../../../pruebas/escenario-de-bancos-recogidos.soporte.js';
import { delMovimiento } from '../../../pruebas/escenario-de-costo-asignado.soporte.js';
import { regenerar } from '../../../pruebas/regeneracion.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

let e: BancosRecogidos;

beforeEach(async () => {
  e = await armarBancosRecogidos();
  e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.iva.id, 'concepto-2');
});

/** La nota de la apertura pasa a febrero y en abril se le cambia el concepto. */
async function preparar() {
  await e.avisar(e.evento('bancos.movimiento_registrado', nota(), '2025-12-10T12:00:00Z'));
  await e.armar();
  const despues = nota({ fecha: '2026-02-10' });
  await e.avisar(e.evento('bancos.movimiento_corregido', { movimientoId: 'mov-1', antes: nota(), despues }));
  const conceptos = despues.conceptos;
  const cambio = e.evento(
    'bancos.movimiento_reclasificado',
    {
      ...{ empresaId: 'e', movimientoId: 'mov-1', cuentaBancariaId: 'banco-1', tipo: 'debito' },
      ...{ fecha: '2026-04-02', fechaOriginal: '2026-02-10', montoCentavos: 100_000, revertido: false },
      ...{ conceptosAntes: conceptos, conceptosDespues: [{ ...conceptos[0]!, conceptoId: 'concepto-2' }] },
      ...{ marcadoAntes: false, marcadoDespues: false },
    },
    '2026-04-02T12:00:00Z',
  );
  await e.avisar(cambio);
  return cambio;
}

describe.each([
  ['la contraria', 3],
  ['la nota como quedó', 2],
])('regenerar el mes de %s', (_, mes) => {
  it.each([false, true])('conserva el cambio de concepto de abril (abril cerrado: %s)', async (cerrado) => {
    const cambio = await preparar();
    if (cerrado) e.periodos.poner(2026, 4, 'cerrado');

    const { anuladas } = await regenerar(e, 2026, mes);

    expect(anuladas).toBe(1);
    expect(e.hechos.de(cambio.id)?.estado).toBe('contabilizado');
    expect(saldoDe(e, e.cuentasDeHechos.iva.id)).toBe(100_000);
    expect(saldoDe(e, e.cuentasDeHechos.gasto.id)).toBe(0);
  });
});

async function enlazarCultivos() {
  const crear = async (codigo: string, nombre: string) => (await e.crearDetalle({ codigo, nombre })).id;
  const cuentas = { enProceso: await crear('1.7', 'Cultivos en proceso'), otros: await crear('1.8', 'Otros ingresos') };
  e.enlaces.enlazar('cultivos_en_proceso', cuentas.enProceso, 'maiz');
  e.enlaces.enlazar('otros_ingresos', cuentas.otros);
  e.enlaces.enlazar('iva_no_acreditable', await crear('1.3', 'IVA no acreditable'));
  e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', e.cuentasDeHechos.reversa.id);
  return cuentas;
}

const original = () => nota({ montoCentavos: 112_000 });
const comoQuedo = () => nota({ montoCentavos: 112_000, fecha: '2026-12-15' });

async function registrarYArmar() {
  await e.avisar(e.evento('bancos.movimiento_registrado', original(), '2025-12-10T12:00:00Z'));
  await e.armar();
}

/** La contraria queda en enero de 2027 y la nota como quedó, en diciembre de 2026. */
async function corregirFecha() {
  const datos = { movimientoId: 'mov-1', antes: original(), despues: comoQuedo() };
  await e.avisar(e.evento('bancos.movimiento_corregido', datos, '2027-01-05T12:00:00Z'));
}

async function asignarCosto() {
  const costo = delMovimiento({ fecha: '2026-12-20' }).datos;
  await e.avisar(e.evento('cultivos.costo_asignado', costo, '2027-01-06T12:00:00Z'));
}

async function prepararConCosto() {
  const cuentas = await enlazarCultivos();
  await registrarYArmar();
  await corregirFecha();
  await asignarCosto();
  return cuentas;
}

const delCosto = () => e.partidasAutomaticas().filter((p) => p.instantanea().origenModulo === 'cultivos.asignaciones');

describe.each([
  ['el ejercicio cerrado', [12, 13]],
  ['solo el mes cerrado', [12]],
])('regenerar el mes de la contraria con un costo de la nota y %s', (_, cerrados) => {
  it('no toca el costo ni mueve resultados', async () => {
    const cuentas = await prepararConCosto();
    for (const mes of cerrados) e.periodos.poner(2026, mes, 'cerrado');
    const antes = delCosto();

    const { anuladas, reproceso } = await regenerar(e, 2027, 1);

    expect(anuladas).toBe(1);
    expect(reproceso).toMatchObject({ conError: 0 });
    expect(delCosto()).toEqual(antes);
    expect(antes).toHaveLength(1);
    expect(saldoDe(e, cuentas.enProceso)).toBe(112_000);
    expect(saldoDe(e, e.cuentasDeHechos.reversa.id)).toBe(0);
    expect(saldoDe(e, cuentas.otros)).toBe(0);
  });
});

describe('el costo asignado desde una nota que la apertura incluía', () => {
  it('asignado antes de la corrección, sale del gasto cuando ella asienta la nota', async () => {
    const cuentas = await enlazarCultivos();
    await registrarYArmar();
    await asignarCosto();

    await corregirFecha();

    expect(saldoDe(e, cuentas.enProceso)).toBe(112_000);
    expect(saldoDe(e, e.cuentasDeHechos.gasto.id)).toBe(0);
  });

  it('regenerar el mes de una corrección ya reemplazada tampoco lo toca', async () => {
    await prepararConCosto();
    const despues = nota({ montoCentavos: 112_000, fecha: '2026-12-16' });
    const datos = { movimientoId: 'mov-1', antes: comoQuedo(), despues };
    await e.avisar(e.evento('bancos.movimiento_corregido', datos, '2027-02-05T12:00:00Z'));
    e.periodos.poner(2026, 13, 'cerrado');
    const antes = delCosto();

    await regenerar(e, 2027, 1);

    expect(delCosto()).toEqual(antes);
  });
});
