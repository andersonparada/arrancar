import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Contrato } from './contrato.js';
import type { DatosDeContrato } from './datos-de-contrato.js';
import { ContratoInvalido, ContratoNoVigente, RentaIncoherenteConLaClase } from './errores-de-contrato.js';
import { SIN_RENTA } from './renta-de-contrato.js';

const contexto = { empresaId: Identificador.nuevo<'Empresa'>(), numero: 1, anioDeNumero: 0 };

const datos = (cambios: Partial<DatosDeContrato> = {}): DatosDeContrato => ({
  localidadId: crypto.randomUUID(),
  clase: 'arrendamiento',
  lado: 'recibido',
  contraparteId: crypto.randomUUID(),
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  prorrogaAutomatica: false,
  ...SIN_RENTA,
  formaDeRenta: 'dinero',
  periodicidad: 'mensual',
  montoPorPeriodo: '2500',
  moneda: 'gtq',
  montoIncluyeIva: null,
  iusiACargoDe: 'arrendador',
  tipoDeDocumento: null,
  documento: '  Escritura 14  ',
  inscrito: false,
  fechaDeInscripcion: null,
  datosDeInscripcion: null,
  observaciones: null,
  ...cambios,
});

const registrar = (cambios: Partial<DatosDeContrato> = {}) =>
  Contrato.registrar(contexto, datos(cambios), 'Juan Pérez');

describe('registrar', () => {
  it('limpia los datos: moneda en mayúsculas, monto con dos decimales, texto recortado', () => {
    const { moneda, montoPorPeriodo, montoIncluyeIva, documento, estado } = registrar().instantanea();

    expect({ moneda, montoPorPeriodo, montoIncluyeIva, documento, estado }).toEqual({
      moneda: 'GTQ',
      montoPorPeriodo: '2500.00',
      montoIncluyeIva: false,
      documento: 'Escritura 14',
      estado: 'vigente',
    });
  });

  it('el fin debe ser posterior al inicio; sin fin es indefinido', () => {
    expect(() => registrar({ fechaDeFin: '2026-01-01' })).toThrow(ContratoInvalido);
    expect(registrar({ fechaDeFin: null }).instantanea().fechaDeFin).toBeNull();
  });

  it('la fecha de inscripción va si y solo si está inscrito', () => {
    expect(() => registrar({ inscrito: true })).toThrow(ContratoInvalido);
    expect(() => registrar({ fechaDeInscripcion: '2026-02-01' })).toThrow(ContratoInvalido);
    expect(registrar({ inscrito: true, fechaDeInscripcion: '2026-02-01' }).instantanea().inscrito).toBe(true);
  });

  it('el monto debe ser mayor que cero y con a lo más dos decimales', () => {
    expect(() => registrar({ montoPorPeriodo: '0' })).toThrow(RentaIncoherenteConLaClase);
    expect(() => registrar({ montoPorPeriodo: '10.555' })).toThrow(RentaIncoherenteConLaClase);
    expect(() => registrar({ montoPorPeriodo: null })).toThrow(RentaIncoherenteConLaClase);
  });

  it('el porcentaje de la cosecha va de 0 (sin incluir) a 100', () => {
    const porcentaje = (valor: string) =>
      registrar({
        formaDeRenta: 'especie_porcentaje',
        periodicidad: 'por_cosecha',
        montoPorPeriodo: null,
        moneda: null,
        porcentajeDeCosecha: valor,
        producto: 'café',
      });

    expect(porcentaje('50').instantanea().porcentajeDeCosecha).toBe('50');
    expect(() => porcentaje('100.5')).toThrow(RentaIncoherenteConLaClase);
    expect(() => porcentaje('0')).toThrow(RentaIncoherenteConLaClase);
  });

  it('con renta, el día de vencimiento va de 1 a 31 y falta la periodicidad se rechaza', () => {
    expect(() => registrar({ diaDeVencimiento: 32 })).toThrow(RentaIncoherenteConLaClase);
    expect(() => registrar({ periodicidad: null })).toThrow(RentaIncoherenteConLaClase);
    expect(registrar({ diaDeVencimiento: 31 }).instantanea().diaDeVencimiento).toBe(31);
  });
});

describe('el ciclo de vida', () => {
  it('terminar fija la fecha y el motivo; ya terminado no se vuelve a terminar, anular ni corregir', () => {
    const contrato = registrar();
    contrato.terminar({ fecha: '2026-06-30', motivo: ' Venta ' });

    expect(contrato.instantanea()).toMatchObject({
      estado: 'terminado',
      fechaDeTerminacion: '2026-06-30',
      motivoDeTerminacion: 'Venta',
    });
    expect(() => contrato.terminar({ fecha: '2026-07-01', motivo: 'x' })).toThrow(ContratoNoVigente);
    expect(() => contrato.anular({ motivo: 'x', usuarioId: 'u', cuando: new Date() })).toThrow(ContratoNoVigente);
    expect(() => contrato.corregir(datos(), 'Otro')).toThrow(ContratoNoVigente);
  });

  it('anular exige el motivo y deja quién y cuándo', () => {
    const contrato = registrar();
    expect(() => contrato.anular({ motivo: ' ', usuarioId: 'u', cuando: new Date() })).toThrow();
    contrato.anular({ motivo: 'Error', usuarioId: 'u-1', cuando: new Date('2026-11-24T12:00:00Z') });

    expect(contrato.instantanea()).toMatchObject({ estado: 'anulado', anuladoPor: 'u-1', motivoDeAnulacion: 'Error' });
  });
});
