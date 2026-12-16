import { describe, expect, it } from 'vitest';
import { CATALOGO } from '../dominio/calculo/entrada-de-ejemplo.soporte.js';
import { liquidarLaRelacion, type ContextoDeLiquidacion } from './liquidacion-de-la-relacion.js';
import type { HistorialDeLaPersona, NovedadDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

const CONTEXTO: ContextoDeLiquidacion = {
  politica: {
    habilitado: true,
    prestaciones: ['aguinaldo'],
    baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
    periodoAnterior: 'ventana_o_historial',
    divisorAnual: 365,
    empresaAgricola: 'no',
  },
  cifras: {
    aguinaldoPct: '100.0000',
    bono14Pct: '100.0000',
    vacacionesDiasPorAnio: '15.0000',
    periodosAnterioresMaximos: '2.0000',
    mesesDelPromedioAgricola: 3,
    mesesDelPromedioGeneral: 12,
  },
  catalogo: CATALOGO,
  cuotas: {
    empresa: { estadoDeInscripcion: 'inscrita', aplicaIntecap: true },
    parametros: { igssLaboralPct: '4.8300', igssPatronalPct: '10.6700', irtraPct: '1.0000', intecapPct: '1.0000' },
  },
};

const RELACION: RelacionPorLiquidar = {
  trabajadorId: 't1',
  relacionId: 'r1',
  condicionId: 'c1',
  grupoDePagoId: 'g1',
  localidadId: 'l1',
  departamentoId: null,
  claseDeTrabajo: 'intelectual',
  destinoDelCosto: 'administracion',
  datosIncompletos: false,
  fechaDeInicio: '2025-03-01',
  antiguedadDesde: '2025-03-01',
  fechaDeFin: '2025-12-31',
  causaDeFin: 'renuncia',
  tipoDeContrato: 'indefinido',
  modalidadDelPlazo: null,
  fechaDeFinEstimada: null,
  posibleContratoIndefinido: false,
  relacionAnteriorSinFiniquito: false,
  condiciones: [{ vigenteDesde: '2025-03-01', tipoDePago: 'sueldo', unidadDelSalario: 'mes', salarioBase: 420_000 }],
  condicionesDeLaCadena: [],
  conceptoIsrEnLaCondicion: false,
  prestacionFijaEnLaCondicion: false,
  tipoDePago: 'sueldo',
  unidadDelSalario: 'mes',
  salarioBase: 420_000,
  actividad: 'no_agricola',
  afiliadoIgss: false,
  esMadre: false,
};

const HISTORIAL: HistorialDeLaPersona = {
  recibos: [
    ...['2025-03', '2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12'],
  ].map((mes) => ({
    desde: `${mes}-01`,
    hasta: `${mes}-28`,
    baseOrdinaria: 420_000,
    baseVacaciones: 420_000,
  })),
  pagos: [],
  goces: [],
  provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
};

const novedadDe = (clave: string, monto: string, periodo: string | null): NovedadDeFiniquito => ({
  id: `n-${clave}`,
  fecha: '2025-12-31',
  clase: 'monto',
  motivoDeAusencia: null,
  conceptoId: clave,
  cantidad: null,
  monto,
  periodoDePrestacion: periodo,
  registradaPor: null,
});

const montoDeAguinaldo = (novedades: NovedadDeFiniquito[]) =>
  liquidarLaRelacion(RELACION, { contexto: CONTEXTO, propios: { historial: HISTORIAL, novedades } })
    .recibo.lineas.filter(({ naturaleza }) => naturaleza === 'aguinaldo')
    .reduce((suma, { monto }) => suma + monto, 0);

describe('liquidar una relación', () => {
  it('una novedad de aguinaldo de un período cuenta como pago a cuenta: no se paga dos veces', () => {
    const completo = montoDeAguinaldo([]);
    const conNovedad = montoDeAguinaldo([novedadDe('aguinaldo', '1000.00', '2024-12-01')]);

    expect(completo).toBeGreaterThan(100_000);
    expect(conNovedad).toBe(completo);
  });

  it('una novedad de aguinaldo de otro período no abona al del finiquito', () => {
    const completo = montoDeAguinaldo([]);
    const otro = montoDeAguinaldo([novedadDe('aguinaldo', '1000.00', '2023-12-01')]);
    expect(otro).toBe(completo + 100_000);
  });

  it('con Aguinaldo o Bono 14 fijo en la condición y aguinaldo en el finiquito, avisa del posible doble pago', () => {
    const codigos = (relacion: RelacionPorLiquidar) =>
      liquidarLaRelacion(relacion, {
        contexto: CONTEXTO,
        propios: { historial: HISTORIAL, novedades: [] },
      }).recibo.avisos.map(({ codigo }) => codigo);

    expect(codigos({ ...RELACION, prestacionFijaEnLaCondicion: true })).toContain(
      'prestacion_por_condicion_por_revisar',
    );
    expect(codigos(RELACION)).not.toContain('prestacion_por_condicion_por_revisar');
  });

  describe('lo que una condición anterior de la cadena ya pagó del aguinaldo (§26.6)', () => {
    /** La última condición ya no paga el aguinaldo; una anterior lo pagó fijo, con el período del recibo que lo pagó. */
    const conPagoPorCondicion = (hasta: string, relacion: RelacionPorLiquidar = RELACION) => {
      const pago = {
        prestacion: 'aguinaldo' as const,
        periodo: '2025-12-01',
        monto: 10_000,
        porCondicion: true,
        hasta,
      };
      return liquidarLaRelacion(relacion, {
        contexto: CONTEXTO,
        propios: { historial: { ...HISTORIAL, pagos: [pago] }, novedades: [] },
      });
    };
    const delPeriodo = (liquidada: ReturnType<typeof liquidarLaRelacion>) => {
      const computo = liquidada.computos?.find(({ periodoDePrestacion }) => periodoDePrestacion === '2025-12-01');
      if (computo === undefined) throw new Error('El finiquito debía traer el cómputo del período de 2025-12-01');
      return computo;
    };

    it('una condición anterior de la misma relación: no se paga dos veces y sale el aviso', () => {
      const liquidada = conPagoPorCondicion('2025-06-30');
      expect(delPeriodo(liquidada).yaPagado).toBe(10_000);
      expect(delPeriodo(liquidada).monto).toBe(delPeriodo(liquidada).calculado - 10_000);
      expect(liquidada.recibo.avisos.map(({ codigo }) => codigo)).toContain('prestacion_por_condicion_por_revisar');
    });

    it('una relación anterior de la cadena de antigüedad: lo mismo', () => {
      const cadena = { ...RELACION, fechaDeInicio: '2025-06-01', antiguedadDesde: '2024-01-01' };
      const liquidada = conPagoPorCondicion('2024-12-31', cadena);
      expect(delPeriodo(liquidada).yaPagado).toBe(10_000);
      expect(liquidada.recibo.avisos.map(({ codigo }) => codigo)).toContain('prestacion_por_condicion_por_revisar');
    });

    it('si el pago fue por novedad no sale el aviso de la condición', () => {
      const pago = { prestacion: 'aguinaldo' as const, periodo: '2025-12-01', monto: 10_000, hasta: '2025-06-30' };
      const liquidada = liquidarLaRelacion(RELACION, {
        contexto: CONTEXTO,
        propios: { historial: { ...HISTORIAL, pagos: [pago] }, novedades: [] },
      });
      expect(liquidada.recibo.avisos.map(({ codigo }) => codigo)).not.toContain('prestacion_por_condicion_por_revisar');
    });
  });

  it('la persona con es_madre lleva el aviso de posible inamovilidad en su recibo', () => {
    const codigos = (relacion: RelacionPorLiquidar) =>
      liquidarLaRelacion(relacion, {
        contexto: CONTEXTO,
        propios: { historial: HISTORIAL, novedades: [] },
      }).recibo.avisos.map(({ codigo }) => codigo);

    expect(codigos({ ...RELACION, esMadre: true })).toContain('terminacion_con_posible_inamovilidad');
    expect(codigos(RELACION)).not.toContain('terminacion_con_posible_inamovilidad');
  });

  it('con el concepto ISR en la condición y vacaciones compensadas, avisa que el ISR del finiquito se revise', () => {
    const conVacaciones = {
      ...CONTEXTO,
      politica: { ...CONTEXTO.politica, prestaciones: ['aguinaldo' as const, 'vacaciones' as const] },
    };
    const avisos = (relacion: RelacionPorLiquidar) =>
      liquidarLaRelacion(relacion, {
        contexto: conVacaciones,
        propios: { historial: HISTORIAL, novedades: [] },
      }).recibo.avisos.map(({ codigo }) => codigo);

    expect(avisos({ ...RELACION, conceptoIsrEnLaCondicion: true })).toContain('isr_de_finiquito_por_revisar');
    expect(avisos(RELACION)).not.toContain('isr_de_finiquito_por_revisar');
  });

  it('sin vacaciones compensadas no avisa del ISR aunque la condición lo tenga', () => {
    const codigos = liquidarLaRelacion(
      { ...RELACION, conceptoIsrEnLaCondicion: true },
      { contexto: CONTEXTO, propios: { historial: HISTORIAL, novedades: [] } },
    ).recibo.avisos.map(({ codigo }) => codigo);

    expect(codigos).not.toContain('isr_de_finiquito_por_revisar');
  });
});
