import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from '../dominio/calculo/finiquito/finiquito.js';
import type { ReciboHistorico } from '../dominio/calculo/finiquito/tipos.js';
import { avisosDeLaRelacion } from './avisos-de-la-liquidacion.js';
import { entradaDeFiniquito, type CifrasLeidasParaElFiniquito } from './armador-de-finiquito.js';
import type { HistorialDeLaPersona, PoliticaDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

const CIFRAS: CifrasLeidasParaElFiniquito = {
  aguinaldoPct: '100.0000',
  bono14Pct: '100.0000',
  vacacionesDiasPorAnio: '15.0000',
  periodosAnterioresMaximos: '2.0000',
  mesesDelPromedioAgricola: 3,
  mesesDelPromedioGeneral: 12,
};

const POLITICA: PoliticaDeFiniquito = {
  habilitado: true,
  prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
  periodoAnterior: 'ventana_o_historial',
  divisorAnual: 365,
  empresaAgricola: 'segun_condicion',
};

/** Una secretaria con Q4,200 al mes, indefinida, que se va en la fecha indicada. */
function relacionDe(cambios: Partial<RelacionPorLiquidar> = {}): RelacionPorLiquidar {
  return {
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
    fechaDeFin: '2026-07-10',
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
    afiliadoIgss: true,
    esMadre: false,
    ...cambios,
  };
}

const mensuales = (meses: string[]): ReciboHistorico[] =>
  meses.map((mes) => ({
    desde: `${mes}-01`,
    hasta: `${mes}-${String(new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).getUTCDate())}`,
    baseOrdinaria: 420_000,
    baseVacaciones: 420_000,
  }));

const historialDe = (cambios: Partial<HistorialDeLaPersona> = {}): HistorialDeLaPersona => ({
  recibos: [],
  pagos: [],
  goces: [],
  provisiones: [],
  ...cambios,
});

const MESES_2025_2026 = [
  ...['2025-03', '2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12'],
  ...['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'],
];

const computoDe = (relacion: RelacionPorLiquidar, historial: HistorialDeLaPersona, politica = POLITICA) =>
  calcularFiniquito(entradaDeFiniquito(relacion, { historial, politica, cifras: CIFRAS })).computos;

describe('liquidación: casos de referencia del diseño (§23.7.6)', () => {
  it('una baja el 10 de julio paga el Bono 14 del período anterior sin pagar y los 10 días del en curso', () => {
    const computos = computoDe(relacionDe(), historialDe({ recibos: mensuales(MESES_2025_2026) }));
    const bono = (periodo: string) =>
      computos.find((c) => c.prestacion === 'bono_14' && c.periodoDePrestacion === periodo);
    expect(bono('2025-07-01')?.monto).toBe(420_000);
    expect(bono('2026-07-01')?.monto).toBe(11_507);
  });

  it('una recontratación en labor permanente hereda la antigüedad y lo pagado de la cadena abona', () => {
    const relacion = relacionDe({
      fechaDeInicio: '2026-01-10',
      antiguedadDesde: '2025-03-01',
      fechaDeFin: '2026-03-01',
    });
    const historial = historialDe({
      recibos: mensuales(MESES_2025_2026.slice(0, 11)),
      pagos: [{ prestacion: 'aguinaldo', periodo: '2024-12-01', monto: 100_000, hasta: '2025-11-30' }],
    });
    const aguinaldo = computoDe(relacion, historial).find((c) => c.periodoDePrestacion === '2024-12-01');
    expect(aguinaldo?.yaPagado).toBe(100_000);
  });

  it('una recontratación temporal corta la cadena: lo pagado de la relación anterior no abona', () => {
    const relacion = relacionDe({
      fechaDeInicio: '2026-01-10',
      antiguedadDesde: '2026-01-10',
      fechaDeFin: '2026-03-01',
    });
    const historial = historialDe({
      pagos: [{ prestacion: 'aguinaldo', periodo: '2024-12-01', monto: 100_000, hasta: '2025-11-30' }],
    });
    expect(computoDe(relacion, historial).filter((c) => c.periodoDePrestacion === '2024-12-01')).toEqual([]);
  });

  it('con la empresa agrícola del art. 134 las vacaciones se promedian con 3 meses, aunque la condición no sea agrícola', () => {
    const relacion = relacionDe();
    const historial = historialDe({ recibos: mensuales(MESES_2025_2026) });
    const vacaciones = (politica: PoliticaDeFiniquito) =>
      computoDe(relacion, historial, politica).find((c) => c.prestacion === 'vacaciones')!;
    expect(vacaciones({ ...POLITICA, empresaAgricola: 'si' }).ventanaDesde).toBe('2026-04-11');
    expect(vacaciones({ ...POLITICA, empresaAgricola: 'no' }).ventanaDesde).toBe('2025-07-11');
    expect(vacaciones(POLITICA).ventanaDesde).toBe('2025-07-11');
  });

  it('con el aniversario dentro del período, el año anterior se paga aparte y el nuevo corre desde el aniversario', () => {
    const relacion = relacionDe({ fechaDeFin: '2026-03-15' });
    const historial = historialDe({ recibos: mensuales(MESES_2025_2026.slice(0, 13)) });
    const vacaciones = computoDe(relacion, historial).find((c) => c.prestacion === 'vacaciones')!;
    expect(vacaciones.computoDesde).toBe('2026-03-01');
    expect(vacaciones.diasComputados).toBe('15.00');
    expect(vacaciones.diasPendientesIniciales).toBe('15.00');
  });
});

const codigos = (cambios: Partial<RelacionPorLiquidar>) =>
  avisosDeLaRelacion(relacionDe(cambios), POLITICA).map(({ codigo }) => codigo);

describe('liquidación: avisos de lo que el finiquito no calcula', () => {
  it('el despido injustificado de un indefinido deja la indemnización fuera del sistema', () => {
    expect(codigos({ causaDeFin: 'despido_injustificado' })).toContain('indemnizacion_fuera_del_sistema');
  });

  it('el despido indirecto deja la indemnización fuera del sistema, sin aviso del art. 84', () => {
    expect(codigos({ causaDeFin: 'despido_indirecto' })).toContain('indemnizacion_fuera_del_sistema');
    const plazoFijo = {
      tipoDeContrato: 'plazo_fijo',
      modalidadDelPlazo: 'hecho',
      causaDeFin: 'despido_indirecto',
    } as const;
    const avisos = codigos(plazoFijo);
    expect(avisos).toContain('indemnizacion_fuera_del_sistema');
    expect(avisos).not.toContain('terminacion_antes_del_plazo');
  });

  it('el fin de plazo de un contrato que se tiene por indefinido también (CT art. 26)', () => {
    const cambios = {
      tipoDeContrato: 'plazo_fijo',
      causaDeFin: 'fin_de_plazo_u_obra',
      posibleContratoIndefinido: true,
    } as const;
    expect(codigos(cambios)).toContain('indemnizacion_fuera_del_sistema');
    expect(codigos({ ...cambios, posibleContratoIndefinido: false })).not.toContain('indemnizacion_fuera_del_sistema');
  });

  it('terminar un plazo fijo antes de su fecha avisa del art. 84 y de la indemnización', () => {
    const cambios = {
      tipoDeContrato: 'plazo_fijo',
      modalidadDelPlazo: 'fecha',
      fechaDeFinEstimada: '2026-12-31',
      causaDeFin: 'despido_injustificado',
    } as const;
    expect(codigos(cambios)).toEqual(
      expect.arrayContaining(['terminacion_antes_del_plazo', 'indemnizacion_fuera_del_sistema']),
    );
    expect(codigos({ ...cambios, causaDeFin: 'fin_de_plazo_u_obra' })).not.toContain('terminacion_antes_del_plazo');
  });

  it('despedir sin causa a un cortador de cosecha (plazo fijo por hecho) o una obra avisa del art. 84', () => {
    const cosecha = {
      tipoDeContrato: 'plazo_fijo',
      modalidadDelPlazo: 'hecho',
      fechaDeFinEstimada: null,
      causaDeFin: 'despido_injustificado',
    } as const;
    const obra = { ...cosecha, tipoDeContrato: 'obra_determinada', modalidadDelPlazo: null } as const;
    for (const cambios of [cosecha, obra]) {
      expect(codigos(cambios)).toEqual(
        expect.arrayContaining(['terminacion_antes_del_plazo', 'indemnizacion_fuera_del_sistema']),
      );
    }
    expect(codigos({ ...cosecha, causaDeFin: 'despido_justificado' })).not.toContain('terminacion_antes_del_plazo');
  });

  it('el fallecimiento avisa de la prestación post mortem', () => {
    expect(codigos({ causaDeFin: 'fallecimiento' })).toContain('prestacion_post_mortem_fuera_del_sistema');
  });

  it('otra relación terminada sin finiquito se avisa', () => {
    expect(codigos({ relacionAnteriorSinFiniquito: true })).toContain('relacion_anterior_sin_finiquito');
    expect(codigos({})).toEqual([]);
  });
});
