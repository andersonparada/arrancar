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
