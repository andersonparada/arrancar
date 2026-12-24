/** CT-ORI-n, H10: reclasificar un movimiento bancario sale de la cuenta que se usó y no mueve resultados de otro año. */
import { beforeEach, describe, expect, it } from 'vitest';
import { armarEscenarioDeHechos, eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { saldoDe, saldosDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
/** C1, C2 y D son de resultados; B1, B2, B3 y la de pagos por aplicar, de balance. */
const cuentas = {} as Record<'c1' | 'c2' | 'd' | 'b1' | 'b2' | 'b3' | 'pagos' | 'ajustes', string>;

const balance = async (codigo: string) => (await e.crearDetalle({ codigo, nombre: `Balance ${codigo}` })).id;
const resultados = async (codigo: string) =>
  (
    await e.crearDetalle({
      ...{ codigo, nombre: `Gasto ${codigo}`, tipo: 'resultados', rubro: 'otros_gastos' },
      ...{ claseDeFlujo: 'operacion', naturaleza: 'deudora' },
    })
  ).id;

const enlazarConcepto = (conceptoId: string, cuentaId: string) =>
  e.enlaces.enlazar('concepto_bancario', cuentaId, conceptoId);

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  Object.assign(cuentas, {
    c1: e.cuentasDeHechos.gasto.id,
    ajustes: e.cuentasDeHechos.reversa.id,
    c2: await resultados('2.6'),
    d: await resultados('2.7'),
    b1: await balance('1.4'),
    b2: await balance('1.6'),
    b3: await balance('1.8'),
    pagos: await balance('1.9'),
  });
  e.enlaces.enlazar('cuenta_bancaria', e.banco.id, 'banco-1');
  e.enlaces.enlazar('pagos_por_aplicar', cuentas.pagos);
  e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', cuentas.ajustes);
  enlazarConcepto('x', cuentas.c1);
  enlazarConcepto('y', cuentas.d);
});

const concepto = (conceptoId: string, montoCentavos = 100_000, claveDeSistema: string | null = null) => ({
  ...{ conceptoId, claveDeSistema, actividadDeFlujo: 'operacion', montoCentavos },
});

const registrada = (fecha = '2026-03-10', conceptos = [concepto('x')]) =>
  eventoRegistrado('bancos.movimiento_registrado', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', cuentaBancariaId: 'banco-1', tipo: 'debito', fecha },
    montoCentavos: conceptos.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0),
    ...{ conceptos, marcadoParaCuentasPorPagar: false, interesBrutoCentavos: null, isrRetenidoCentavos: null },
    ...{ beneficiario: null, numero: 5, chequeId: null, transferenciaId: null },
  });

const reclasificada = (fecha: string, cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('bancos.movimiento_reclasificado', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', cuentaBancariaId: 'banco-1', tipo: 'debito', fecha },
    ...{ fechaOriginal: '2026-03-10', montoCentavos: 100_000, revertido: false },
    ...{ conceptosAntes: [concepto('x')], conceptosDespues: [concepto('y')] },
    ...{ marcadoAntes: false, marcadoDespues: false },
    ...cambios,
  });

const de = (antes: string, despues: string) => ({
  conceptosAntes: [concepto(antes)],
  conceptosDespues: [concepto(despues)],
});

const AVISO = 'reclasificacion_de_ejercicio_anterior';

describe('(a) en el mismo ejercicio sale de la cuenta que de verdad se usó', () => {
  it('con el enlace del concepto viejo cambiado, abona la cuenta del movimiento', async () => {
    await e.avisar(registrada());
    enlazarConcepto('x', cuentas.c2);

    await e.avisar(reclasificada('2026-04-02'));

    expect([saldoDe(e, cuentas.c1), saldoDe(e, cuentas.c2), saldoDe(e, cuentas.d)]).toEqual([0, 0, 100_000]);
  });

  it('con diciembre reabierto y el movimiento en enero, la partida queda en enero', async () => {
    e.periodos.poner(2026, 12, 'cerrado');
    await e.avisar(registrada('2026-12-20'));
    e.periodos.poner(2026, 12, 'abierto');

    await e.avisar(reclasificada('2026-12-29'));

    expect(saldosDe(e, 2026)).toEqual({});
    expect([saldoDe(e, cuentas.c1, 2027), saldoDe(e, cuentas.d, 2027)]).toEqual([0, 100_000]);
  });
});

describe('(b) otro ejercicio, de resultados a resultados', () => {
  it('no hay partida y queda el aviso en un mes abierto, sin pedir el enlace de ajustes', async () => {
    e.enlaces.quitar('ajustes_de_ejercicios_anteriores');
    await e.avisar(registrada());
    const evento = reclasificada('2027-02-01');

    await e.avisar(evento);

    expect(e.partidasAutomaticas()).toHaveLength(1);
    expect(e.hechos.avisos.get(evento.id)).toBe(AVISO);
    expect(e.hechos.de(evento.id)).toMatchObject({
      ...{ estado: 'sin_partida', fechaDelHecho: '2027-02-01' },
      errorDetalle:
        'El movimiento es de 2026: no se hizo partida, porque la utilidad no cambia y solo cambia la clasificación ' +
        'de ese año. Revise con su contador si debe rectificar la declaración de ISR de ese año.',
    });
  });

  it('los dos conceptos en la misma cuenta no dejan partida ni aviso', async () => {
    enlazarConcepto('y', cuentas.c1);
    await e.avisar(registrada());
    const evento = reclasificada('2027-02-01');

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.hechos.avisos.has(evento.id)).toBe(false);
  });

  it('pasar después a balance saca la parte de resultados por ajustes de ejercicios anteriores', async () => {
    enlazarConcepto('z', cuentas.b1);
    await e.avisar(registrada());
    await e.avisar(reclasificada('2027-02-01'));

    await e.avisar(reclasificada('2027-03-01', de('y', 'z')));

    expect(saldosDe(e, 2027)).toEqual({ [cuentas.b1]: 100_000, [cuentas.ajustes]: -100_000 });
  });
});

describe('(c) otro ejercicio, entre resultados y balance', () => {
  it('un gasto que era un pago a proveedor: pagos por aplicar contra ajustes, con aviso', async () => {
    await e.avisar(registrada());
    const evento = reclasificada('2027-02-01', {
      conceptosDespues: [concepto('pago', 100_000, 'pago_a_proveedor')],
      marcadoDespues: true,
    });

    await e.avisar(evento);

    expect(saldosDe(e, 2027)).toEqual({ [cuentas.pagos]: 100_000, [cuentas.ajustes]: -100_000 });
    expect(e.hechos.avisos.get(evento.id)).toBe(AVISO);
    expect(e.hechos.de(evento.id)).toMatchObject({
      estado: 'contabilizado',
      errorDetalle:
        'El movimiento es de 2026: la parte de resultados quedó en «Ajustes de ejercicios anteriores». Revise con ' +
        'su contador si debe rectificar la declaración de ISR de ese año.',
    });
  });

  it('de balance a resultados, el gasto de aquel año va a ajustes; y volver lo deja en cero', async () => {
    enlazarConcepto('x', cuentas.b1);
    await e.avisar(registrada());
    await e.avisar(reclasificada('2027-02-01'));
    expect(saldosDe(e, 2027)).toEqual({ [cuentas.b1]: -100_000, [cuentas.ajustes]: 100_000 });

    await e.avisar(reclasificada('2027-03-01', de('y', 'x')));

    expect(saldosDe(e, 2027)).toEqual({});
  });

  it('sin el enlace de ajustes, espera', async () => {
    enlazarConcepto('y', cuentas.b1);
    e.enlaces.quitar('ajustes_de_ejercicios_anteriores');
    await e.avisar(registrada());
    const evento = reclasificada('2027-02-01');

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
  });

  it('de un desglose, solo la parte que pasa a balance queda en ajustes contra su cuenta', async () => {
    enlazarConcepto('z', cuentas.b1);
    await e.avisar(registrada('2026-03-10', [concepto('x')]));
    const evento = reclasificada('2027-02-01', {
      conceptosDespues: [concepto('y', 60_000), concepto('z', 40_000)],
    });

    await e.avisar(evento);

    expect(saldosDe(e, 2027)).toEqual({ [cuentas.b1]: 40_000, [cuentas.ajustes]: -40_000 });
  });
});

describe('(d) otro ejercicio, de balance a balance', () => {
  it('partida normal; lo que sale usa la cuenta original, sin aviso', async () => {
    enlazarConcepto('x', cuentas.b1);
    enlazarConcepto('y', cuentas.b3);
    await e.avisar(registrada());
    enlazarConcepto('x', cuentas.b2);
    const evento = reclasificada('2027-02-01');

    await e.avisar(evento);

    expect(saldosDe(e, 2027)).toEqual({ [cuentas.b1]: -100_000, [cuentas.b3]: 100_000 });
    expect(e.hechos.avisos.has(evento.id)).toBe(false);
  });
});
