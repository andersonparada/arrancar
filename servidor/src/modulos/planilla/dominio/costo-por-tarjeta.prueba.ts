import { describe, expect, it } from 'vitest';
import type { PoliticasContablesEnElEvento } from '../../core/contratos/planilla.contratos.js';
import { costoPorTarjeta } from './costo-por-tarjeta.js';
import type { LineaParaElEvento } from './eventos-de-planilla.js';

const politicas: PoliticasContablesEnElEvento = {
  registraProvisiones: true,
  asientaVentajaEconomica: false,
  separaNoDeducibles: false,
  liberacionEnProduccion: 'por_asignar',
};

const fila = (cambios: Partial<LineaParaElEvento>): LineaParaElEvento => ({
  trabajadorId: 't',
  terceroId: 'te',
  relacionId: 'r',
  cotizaIgss: true,
  conceptoId: 'c',
  tipo: 'ingreso',
  naturaleza: 'salario_ordinario',
  destino: 'produccion',
  localidadId: 'finca',
  moduloDeRubro: 'cultivos',
  tarjeta: { id: 'tarjeta', fecha: '2026-05-11', comun: false },
  monto: 1000,
  beneficiarioTerceroId: null,
  descuentoId: null,
  claseDeDescuento: null,
  ...cambios,
});

const calcular = (filas: LineaParaElEvento[], cambios: Partial<PoliticasContablesEnElEvento> = {}) =>
  costoPorTarjeta(filas, { cargos: new Map(), liberaciones: [], politicas: { ...politicas, ...cambios } });

describe('el costo de cada tarjeta del día', () => {
  it('junta salario y cargas, sin descuentos ni lo que no se asienta', () => {
    const [tarjeta] = calcular([
      fila({}),
      fila({ tipo: 'aporte_patronal', naturaleza: 'igss_patronal', monto: 100 }),
      fila({ tipo: 'provision', naturaleza: 'provision_aguinaldo', monto: 80 }),
      fila({ tipo: 'descuento', naturaleza: 'igss_laboral', monto: 48 }),
      fila({ naturaleza: 'ventaja_economica', monto: 500 }),
    ]);

    expect(tarjeta).toMatchObject({ salarialCentavos: 1000, cargasCentavos: 180, sinIgssCentavos: 0 });
  });

  it('sin registrar provisiones no las lleva, y marca a quien no cotiza', () => {
    const provision = fila({ tipo: 'provision', naturaleza: 'provision_aguinaldo', monto: 80 });

    const [tarjeta] = calcular([fila({ cotizaIgss: false }), provision], { registraProvisiones: false });

    expect(tarjeta).toMatchObject({ cargasCentavos: 0, sinIgssCentavos: 1000 });
  });

  it('de lo que canceló una provisión solo va el exceso', () => {
    const cargos = new Map([[0, { contraProvisionCentavos: 700, excesoCentavos: 300 }]]);

    const [tarjeta] = costoPorTarjeta([fila({ naturaleza: 'aguinaldo' })], { cargos, politicas, liberaciones: [] });

    expect(tarjeta?.salarialCentavos).toBe(300);
  });

  it('lo liberado de una provisión resta en la tarjeta de donde salió', () => {
    const liberacion = {
      conceptoId: 'c',
      tipo: 'indemnizacion' as const,
      destino: 'produccion' as const,
      localidadId: 'finca',
      moduloDeRubro: 'cultivos' as const,
      terceroId: null,
      cotizaIgss: true,
      montoCentavos: 250,
      tarjetaId: 'tarjeta',
    };

    const [tarjeta] = costoPorTarjeta([fila({})], { cargos: new Map(), politicas, liberaciones: [liberacion] });

    expect(tarjeta?.liberacionesCentavos).toBe(250);
  });

  it('nada va a Cultivos sin su módulo o si es de la persona', () => {
    expect(calcular([fila({ moduloDeRubro: null }), fila({ tarjeta: null, deLaPersona: true })])).toEqual([]);
  });

  it('una labor cuya tarjeta no se ve detiene la aprobación en vez de perder su costo', () => {
    expect(() => calcular([fila({ tarjeta: null, deLaPersona: false })])).toThrow('fincas que usted no ve');
  });
});
