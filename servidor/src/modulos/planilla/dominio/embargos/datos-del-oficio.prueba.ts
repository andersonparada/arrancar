import { describe, expect, it } from 'vitest';
import type { SolicitudDeOficio } from './datos-de-orden.js';
import { validarOficio, type OrdenDelOficio } from './datos-del-oficio.js';

const comun: OrdenDelOficio = {
  clase: 'embargo_comun',
  fechaDeNotificacion: '2026-02-20',
  alimentosAtrasadosDesde: null,
};
const alimentos: OrdenDelOficio = { ...comun, clase: 'embargo_alimentos' };

const oficio = (cambios: SolicitudDeOficio = {}): SolicitudDeOficio => ({
  oficioNumero: 'O-15',
  oficioFecha: '2026-02-18',
  recibidaPor: 'Ana Pérez, administración',
  entregaOrdenada: 'al_beneficiario',
  ...cambios,
});

const deAlimentos = (cambios: SolicitudDeOficio = {}) =>
  oficio({
    inicioSegunElOficio: 'no_lo_dice',
    traeAtrasos: 'no_los_ordena',
    alcanzaLoRetenido: 'no',
    ...cambios,
  });

describe('validarOficio', () => {
  it('guarda lo escrito, sin el receptor «al beneficiario», que lo pone la base', () => {
    const datos = validarOficio(oficio({ receptorOrdenado: 'Otra persona' }), comun);

    expect(datos).toMatchObject({ oficioNumero: 'O-15', oficioSinNumero: false, receptorOrdenado: null });
    expect(datos).toMatchObject({ traeAtrasos: null, inicioSegunElOficio: null, queTraeElOficio: null });
  });

  it.each([
    ['sin número y sin marcarlo', oficio({ oficioNumero: null })],
    ['con número y «sin número»', oficio({ oficioSinNumero: true })],
    ['fecha posterior a la recepción', oficio({ oficioFecha: '2026-02-21' })],
    ['sin quién lo recibió', oficio({ recibidaPor: '' })],
    ['hora sin de dónde sale', oficio({ recibidaALas: '14:30' })],
    ['hora mal escrita', oficio({ recibidaALas: '25:00', origenDeLaHora: 'sello' })],
    ['sin decir a quién entregar', oficio({ entregaOrdenada: null })],
    ['a una cuenta sin cuenta', oficio({ entregaOrdenada: 'a_una_cuenta', receptorOrdenado: 'Juana López' })],
    ['al juzgado sin decir cuál', oficio({ entregaOrdenada: 'al_juzgado' })],
    ['datos de alimentos en un común', oficio({ traeAtrasos: 'no_los_ordena' })],
  ])('rechaza: %s', (_caso, solicitud) => {
    expect(() => validarOficio(solicitud, comun)).toThrow();
  });

  it.each([
    ['sin desde cuándo rigen', deAlimentos({ inicioSegunElOficio: null })],
    ['rige desde una fecha sin escribirla', deAlimentos({ inicioSegunElOficio: 'fecha' })],
    ['sin decir si trae atrasos', deAlimentos({ traeAtrasos: null })],
    ['atrasos sin desde cuándo', deAlimentos({ traeAtrasos: 'si' })],
    ['monto de atrasos sin atrasos', deAlimentos({ montoDeAtrasos: '500' })],
    ['sin decir si alcanza lo retenido', deAlimentos({ alcanzaLoRetenido: null })],
  ])('rechaza en alimentos: %s', (_caso, solicitud) => {
    expect(() => validarOficio(solicitud, alimentos)).toThrow();
  });

  it('con desde cuándo son los atrasos, el oficio los trae', () => {
    const orden = { ...alimentos, alimentosAtrasadosDesde: '2026-01-01' };

    expect(validarOficio(deAlimentos({ traeAtrasos: 'si', montoDeAtrasos: '500' }), orden)).toMatchObject({
      traeAtrasos: 'si',
      montoDeAtrasos: '500.00',
    });
    expect(() => validarOficio(deAlimentos(), orden)).toThrow('desde cuándo');
  });

  it('lo que no es embargo no lleva oficio', () => {
    const prestamo: OrdenDelOficio = { ...comun, clase: 'prestamo_de_tercero' };

    expect(validarOficio({ oficioSinNumero: false }, prestamo)).toBeNull();
    expect(() => validarOficio({ oficioNumero: '1' }, prestamo)).toThrow('solo de los embargos');
  });
});
