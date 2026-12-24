/** El escenario de reclasificar un movimiento bancario (`mov-1`, débito de Q1,000.00 con el concepto `x`). */
import { beforeEach } from 'vitest';
import { armarEscenarioDeHechos, eventoRegistrado } from './escenario-de-hechos.soporte.js';

/** El de la prueba en curso: lo llena `usarEscenarioDeReclasificacion`. */
export let e: Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
/** C1, C2 y D son de resultados; B1, B2, B3 y la de pagos por aplicar, de balance. */
export const cuentas = {} as Record<'c1' | 'c2' | 'd' | 'b1' | 'b2' | 'b3' | 'pagos' | 'ajustes', string>;

const balance = async (codigo: string) => (await e.crearDetalle({ codigo, nombre: `Balance ${codigo}` })).id;
const resultados = async (codigo: string) =>
  (
    await e.crearDetalle({
      ...{ codigo, nombre: `Gasto ${codigo}`, tipo: 'resultados', rubro: 'otros_gastos' },
      ...{ claseDeFlujo: 'operacion', naturaleza: 'deudora' },
    })
  ).id;

export const enlazarConcepto = (conceptoId: string, cuentaId: string) =>
  e.enlaces.enlazar('concepto_bancario', cuentaId, conceptoId);

/** Arma el escenario antes de cada prueba del archivo. */
export const usarEscenarioDeReclasificacion = () =>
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

export const concepto = (conceptoId: string, montoCentavos = 100_000, claveDeSistema: string | null = null) => ({
  ...{ conceptoId, claveDeSistema, actividadDeFlujo: 'operacion', montoCentavos },
});

export const registrada = (fecha = '2026-03-10', conceptos = [concepto('x')]) =>
  eventoRegistrado('bancos.movimiento_registrado', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', cuentaBancariaId: 'banco-1', tipo: 'debito', fecha },
    montoCentavos: conceptos.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0),
    ...{ conceptos, marcadoParaCuentasPorPagar: false, interesBrutoCentavos: null, isrRetenidoCentavos: null },
    ...{ beneficiario: null, numero: 5, chequeId: null, transferenciaId: null },
  });

export const reclasificada = (fecha: string, cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('bancos.movimiento_reclasificado', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', cuentaBancariaId: 'banco-1', tipo: 'debito', fecha },
    ...{ fechaOriginal: '2026-03-10', montoCentavos: 100_000, revertido: false },
    ...{ conceptosAntes: [concepto('x')], conceptosDespues: [concepto('y')] },
    ...{ marcadoAntes: false, marcadoDespues: false },
    ...cambios,
  });

export const de = (antes: string, despues: string) => ({
  conceptosAntes: [concepto(antes)],
  conceptosDespues: [concepto(despues)],
});
