import { describe, expect, it } from 'vitest';
import { claseDeLaAnulacion } from '../anulaciones-de-lo-recogido.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import {
  ReglaDePagoDeRetencionAnulado,
  ReglaDeReasignacionDeRetencionQuitada,
  ReglaDeRetencionPagada,
  ReglaDeRetencionReasignada,
} from './planilla-retenciones.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const reserva = { permiso: 'planilla.embargos.ver', referencia: 'EMB-1234ABCD' };
const base = {
  empresaId: 'e',
  pagoId: 'p-1',
  anio: 2027,
  numero: 12,
  fecha: '2027-01-05',
  forma: 'transferencia',
  movimientoId: 'm-1',
  cuentaBancariaId: 'banco-1',
  montoCentavos: 70_000,
  clase: 'embargo_alimentos',
  beneficiarioTerceroId: 'ter-1',
  reserva,
};

const pagar = (cambios: object = {}) =>
  new ReglaDeRetencionPagada().planear(evento('planilla.retencion_pagada', { ...base, ...cambios }));

describe('el pago de lo retenido', () => {
  it('carga las retenciones en una sola línea reservada contra el banco, con una glosa neutra', () => {
    const plan = pagar();

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'retenciones_a_terceros_por_pagar', terceroId: 'ter-1', debe: 70_000, reserva },
      { rol: 'cuenta_bancaria', haber: 70_000 },
    ]);
    expect(lineasDe(plan)[0]).toMatchObject({ descripcion: 'Retención judicial' });
    expect(plan).toMatchObject({ partida: { glosa: 'Pago 2027-12 de retenciones a terceros' } });
  });

  it('lo que no es embargo va sin reserva y, sin Bancos, contra la caja general', () => {
    const sinBanco = { forma: 'sin_banco', movimientoId: null, cuentaBancariaId: null };
    const plan = pagar({ ...sinBanco, clase: 'cuota_sindical', reserva: null });

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'retenciones_a_terceros_por_pagar', reserva: null },
      { rol: 'caja_general_de_planilla', haber: 70_000 },
    ]);
    expect(lineasDe(plan)[0]).not.toHaveProperty('descripcion');
  });

  it('por transferencia sin la cuenta queda incompleto', () => {
    expect(() => pagar({ cuentaBancariaId: null })).toThrow(HechoIncompleto);
  });

  it.each([
    ['sin_inverso', 'cancelar', 'retroactiva'],
    ['con_inverso', 'reversar', 'por_fecha'],
    [null, 'reversar', 'por_fecha'],
  ])('anulado %s se deshace según Bancos', (anulacionEnBancos, forma, clase) => {
    const anulado = evento('planilla.pago_de_retencion_anulado', {
      ...base,
      anulacionEnBancos,
      fechaDeAnulacion: '2027-02-03',
    });

    expect(new ReglaDePagoDeRetencionAnulado().planear(anulado)).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { fechaDelHecho: '2027-02-03', cancelacion: { forma } },
    });
    expect(claseDeLaAnulacion(anulado)).toBe(clase);
  });
});

describe('pasar lo retenido de una orden a otra', () => {
  const lado = (tercero: string, referencia: string) => ({
    clase: 'embargo_comun',
    beneficiarioTerceroId: tercero,
    reserva: { permiso: 'planilla.embargos.ver', referencia },
  });
  const traslado = {
    empresaId: 'e',
    autorizacionId: 'a-1',
    fecha: '2027-02-01',
    montoCentavos: 40_000,
    origen: lado('ter-a', 'EMB-AAAAAAAA'),
    destino: lado('ter-b', 'EMB-BBBBBBBB'),
  };

  it('carga al beneficiario de la que pierde y abona al de la que recibe, cada línea con su reserva', () => {
    const plan = new ReglaDeRetencionReasignada().planear(evento('planilla.retencion_reasignada', traslado));

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { terceroId: 'ter-a', debe: 40_000, descripcion: 'Retención judicial', reserva: traslado.origen.reserva },
      { terceroId: 'ter-b', haber: 40_000, descripcion: 'Retención judicial', reserva: traslado.destino.reserva },
    ]);
    expect(plan).toMatchObject({ partida: { glosa: 'Reasignación de retenciones a terceros' } });
  });

  it('quitado, se reversa con la fecha en que se quitó', () => {
    const quitado = evento('planilla.reasignacion_de_retencion_quitada', { ...traslado, fecha: '2027-02-09' });

    expect(new ReglaDeReasignacionDeRetencionQuitada().planear(quitado)).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { fechaDelHecho: '2027-02-09', cancelacion: { forma: 'reversar' } },
    });
  });
});
