import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Contrato } from '../../servicios/contratos.api';
import {
  diasHasta,
  etiquetasDeContrato,
  fechaDentroDe,
  nombreDeContrato,
  resumenDeContrato,
} from './detalles-de-contrato';
import { textoDeInscripcion } from './detalles-de-la-ficha-de-contrato';

// Los formatos de cantidades y fechas leen la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

const contrato: Contrato = {
  id: 'c-1',
  numero: 3,
  anioDeNumero: 2026,
  localidadId: 'loc-1',
  localidadNombre: 'Finca El Carmen',
  clase: 'arrendamiento',
  lado: 'recibido',
  contraparteId: 'ter-1',
  contraparte: 'Inversiones Alfa',
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  prorrogaAutomatica: false,
  formaDeRenta: 'dinero',
  periodicidad: 'mensual',
  montoPorPeriodo: '1500.00',
  moneda: 'GTQ',
  montoIncluyeIva: false,
  cantidadPorPeriodo: null,
  unidadDeEspecie: null,
  porcentajeDeCosecha: null,
  producto: null,
  articuloId: null,
  articuloNombre: null,
  unidadDeEspecieId: null,
  unidadDeEspecieNombre: null,
  diaDeVencimiento: 5,
  mesesDeRentaAnticipada: 0,
  iusiACargoDe: 'arrendador',
  tipoDeDocumento: null,
  documento: null,
  inscrito: false,
  fechaDeInscripcion: null,
  datosDeInscripcion: null,
  estado: 'vigente',
  fechaDeTerminacion: null,
  motivoDeTerminacion: null,
  anuladoEn: null,
  motivoDeAnulacion: null,
  observaciones: null,
  archivoId: null,
  parcelas: [
    { parcelaId: 'p-1', codigo: 'P-1', nombre: 'Potrero 1', superficieM2: null },
    { parcelaId: 'p-2', codigo: 'P-2', nombre: 'Potrero 2', superficieM2: null },
  ],
  debeInscribirse: false,
};

const textos = (c: Contrato, hoy: string) => etiquetasDeContrato(c, hoy).map(({ texto }) => texto);

describe('fechas de un contrato', () => {
  it('cuenta los días entre fechas sin que la hora corra el día', () => {
    expect(diasHasta('2026-12-31', '2026-12-01')).toBe(30);
    expect(diasHasta('2026-03-01', '2026-03-02')).toBe(-1);
    expect(diasHasta('2027-01-01', '2026-12-31')).toBe(1);
  });

  it('suma días a una fecha cruzando el mes y el año', () => {
    expect(fechaDentroDe(60, '2026-11-24')).toBe('2027-01-23');
    expect(fechaDentroDe(0, '2026-02-28')).toBe('2026-02-28');
  });
});

describe('marcas de un contrato', () => {
  it('un contrato vigente y lejano no lleva marcas', () => {
    expect(textos(contrato, '2026-03-01')).toEqual([]);
  });

  it('avisa cuántos días faltan cuando está por vencer', () => {
    expect(textos(contrato, '2026-12-01')).toEqual(['Vence en 30 días']);
    expect(textos(contrato, '2026-12-30')).toEqual(['Vence mañana']);
    expect(textos(contrato, '2026-12-31')).toEqual(['Vence hoy']);
  });

  it('dice si ya pasó su plazo sin terminarlo', () => {
    expect(textos(contrato, '2027-01-15')).toEqual(['Plazo vencido']);
  });

  it('un contrato indefinido nunca vence', () => {
    expect(textos({ ...contrato, fechaDeFin: null }, '2030-01-01')).toEqual([]);
  });

  it('marca si debe inscribirse, según lo que calcula el servidor', () => {
    expect(textos({ ...contrato, debeInscribirse: true }, '2026-03-01')).toEqual(['Debe inscribirse']);
  });

  it('un contrato terminado o anulado muestra su estado y no avisa nada más', () => {
    expect(textos({ ...contrato, estado: 'terminado', debeInscribirse: true }, '2026-12-30')).toEqual(['Terminado']);
    expect(textos({ ...contrato, estado: 'anulado' }, '2026-12-30')).toEqual(['Anulado']);
  });
});

describe('resumen de un contrato', () => {
  it('se llama por su número y año', () => {
    expect(nombreDeContrato(contrato)).toBe('Contrato 3-2026');
  });

  it('lista los códigos de sus parcelas y dice que es un arrendamiento recibido', () => {
    const detalles = resumenDeContrato(contrato);

    expect(detalles.find(({ etiqueta }) => etiqueta === 'Parcelas')?.valor).toBe('P-1, P-2');
    expect(detalles.find(({ etiqueta }) => etiqueta === 'Clase')?.valor).toBe('Arrendamiento (recibido)');
  });

  it('un contrato sin renta lo dice con claridad', () => {
    const gratuito = resumenDeContrato({ ...contrato, clase: 'comodato', formaDeRenta: null, periodicidad: null });

    expect(gratuito.find(({ etiqueta }) => etiqueta === 'Renta')?.valor).toBe('Sin renta (gratuito)');
  });

  it('la renta en especie dice cantidad, producto y cada cuánto', () => {
    const especie = resumenDeContrato({
      ...contrato,
      formaDeRenta: 'especie_cantidad',
      cantidadPorPeriodo: '40',
      unidadDeEspecie: 'quintales',
      producto: 'maíz',
      periodicidad: 'por_cosecha',
    });

    expect(especie.find(({ etiqueta }) => etiqueta === 'Renta')?.valor).toContain('maíz');
    expect(especie.find(({ etiqueta }) => etiqueta === 'Renta')?.valor).toContain('por cosecha');
  });
});

describe('inscripción en el registro', () => {
  it('sin inscribir lo dice; inscrito junta la fecha y el número', () => {
    expect(textoDeInscripcion(contrato)).toBe('No está inscrito');
    expect(
      textoDeInscripcion({ ...contrato, inscrito: true, fechaDeInscripcion: null, datosDeInscripcion: 'A-123' }),
    ).toBe('Inscrito · A-123');
  });
});
