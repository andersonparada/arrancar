/** CT-ORI-u: regenerar un mes no deja sin partida lo que Cultivos asignó desde una nota corregida, ni lo posterior. */
import { beforeEach, describe, expect, it } from 'vitest';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import {
  armarEscenarioDeCostoAsignado,
  delMovimiento,
  movimiento,
  nota,
} from '../../../pruebas/escenario-de-costo-asignado.soporte.js';
import { regenerar } from '../../../pruebas/regeneracion.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

let s: Awaited<ReturnType<typeof armarEscenarioDeCostoAsignado>>;

beforeEach(async () => {
  s = await armarEscenarioDeCostoAsignado();
});

const corregida = () =>
  eventoRegistrado('bancos.movimiento_corregido', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', antes: nota() },
    despues: nota({ fecha: '2026-03-12' }),
  });

async function preparar(fecha: string) {
  const costo = delMovimiento({ fecha });
  await s.e.avisar(movimiento(), costo);
  await s.e.avisar(corregida());
  return costo;
}

const mesDe = (fecha: string) => fecha.split('-').map(Number) as [number, number, number];

/** El gasto queda en cero (o en 1,120 si el costo es de otro año, que va a otros ingresos) y en proceso, 1,120. */
async function esperado(fecha: string) {
  const { e, cuentas } = s;
  const deOtroAnio = fecha >= '2027';
  const vigentes = await e.dependencias.origenes.vigentesDe({ modulo: 'cultivos.asignaciones', documentoId: 'asig-1' });
  expect(vigentes).toHaveLength(1);
  expect(saldoDe(e, cuentas.enProceso)).toBe(112_000);
  expect(saldoDe(e, e.cuentasDeHechos.gasto.id)).toBe(deOtroAnio ? 112_000 : 0);
  expect(saldoDe(e, cuentas.otrosIngresos)).toBe(deOtroAnio ? -112_000 : 0);
}

describe.each([
  ['en el mismo año', '2026-04-10'],
  ['en otro año', '2027-02-10'],
])('costo asignado %s desde una nota corregida', (_, fecha) => {
  it('al regenerar su mes queda con su partida', async () => {
    await preparar(fecha);
    const [anio, mes] = mesDe(fecha);

    const { reproceso } = await regenerar(s.e, anio, mes);

    expect(reproceso).toMatchObject({ conError: 0 });
    await esperado(fecha);
  });

  it.each([false, true])('al regenerar el mes de la nota sigue (mes del costo cerrado: %s)', async (cerrado) => {
    await preparar(fecha);
    const [anio, mes] = mesDe(fecha);
    if (cerrado) s.e.periodos.poner(anio, mes, 'cerrado');

    await regenerar(s.e, 2026, 3);

    await esperado(fecha);
  });

  /** La partida replaneada es de la corrección: regenerar el mes del costo la rehace, y con ella lo que le siguió. */
  it('al regenerar el mes del costo no pierde un cambio de concepto de un mes posterior', async () => {
    s.e.enlaces.enlazar('concepto_bancario', s.cuentas.transitoria, 'concepto-2');
    s.e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', s.e.cuentasDeHechos.reversa.id);
    await preparar(fecha);
    const [anio, mes] = mesDe(fecha);
    const conceptos = nota().conceptos;
    const cambio = eventoRegistrado('bancos.movimiento_reclasificado', {
      ...{ empresaId: 'e', movimientoId: 'mov-1', cuentaBancariaId: 'banco-1', tipo: 'debito' },
      ...{ fecha: `${anio}-0${mes + 1}-02`, fechaOriginal: '2026-03-12', montoCentavos: 112_000, revertido: false },
      ...{ conceptosAntes: conceptos, conceptosDespues: [{ ...conceptos[0]!, conceptoId: 'concepto-2' }] },
      ...{ marcadoAntes: false, marcadoDespues: false },
    });
    await s.e.avisar(cambio);
    const antes = saldoDe(s.e, s.cuentas.transitoria);

    await regenerar(s.e, anio, mes);

    expect(antes).toBe(112_000);
    expect(saldoDe(s.e, s.cuentas.transitoria)).toBe(antes);
  });
});

describe('la corrección y el costo en el mismo mes', () => {
  it('al regenerarlo quedan las dos', async () => {
    await preparar('2026-03-20');

    await regenerar(s.e, 2026, 3);

    await esperado('2026-03-20');
  });
});
