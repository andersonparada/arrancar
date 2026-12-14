import type {
  CifrasDeFiniquito,
  ConfiguracionDeFiniquito,
  EntradaDeFiniquito,
} from '../dominio/calculo/finiquito/tipos.js';
import type { HistorialDeLaPersona, PoliticaDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

/** Las cifras de la ley que lee el finiquito, con los dos promedios de las vacaciones (CT art. 134). */
export interface CifrasLeidasParaElFiniquito extends CifrasDeFiniquito {
  mesesDelPromedioAgricola: number;
  mesesDelPromedioGeneral: number;
}

/** El salario mensual solo si se paga por mes o por quincena; con jornal, destajo, mixto o por día u hora, no hay fijo. */
function salarioMensualVigente(relacion: RelacionPorLiquidar): number | null {
  const { tipoDePago, unidadDelSalario: unidad, salarioBase } = relacion;
  if (tipoDePago !== 'sueldo' || salarioBase === null) return null;
  if (unidad === 'mes') return salarioBase;
  return unidad === 'quincena' ? salarioBase * 2 : null;
}

/** ¿La ventana del promedio de las vacaciones es de la empresa agrícola o ganadera (3 meses)? */
function esAgricola(relacion: RelacionPorLiquidar, politica: PoliticaDeFiniquito): boolean {
  if (politica.empresaAgricola === 'segun_condicion') return relacion.actividad === 'agricola';
  return politica.empresaAgricola === 'si';
}

/** Las reglas de la empresa que el cálculo puro necesita. */
function configuracionDe(
  politica: PoliticaDeFiniquito,
  mesesDelPromedioDeVacaciones: number,
): ConfiguracionDeFiniquito {
  return {
    baseDeAguinaldoYBono14: politica.baseDeAguinaldoYBono14,
    divisorAnual: politica.divisorAnual,
    diasPorMes: politica.diasPorMes,
    vacacionesConMinimoDeDias: politica.vacacionesConMinimoDeDias,
    mesesDelPromedioDeVacaciones,
  };
}

/**
 * La entrada del finiquito de una relación: su historial recortado a la **cadena de antigüedad** (los recibos, pagos y
 * goces de una relación anterior que cortó la antigüedad no cuentan, §23.7.4), el salario vigente, las reglas de la
 * empresa y las cifras de la ley.
 */
export function entradaDeFiniquito(
  relacion: RelacionPorLiquidar,
  datos: { historial: HistorialDeLaPersona; politica: PoliticaDeFiniquito; cifras: CifrasLeidasParaElFiniquito },
): EntradaDeFiniquito {
  const { historial, politica, cifras } = datos;
  const { antiguedadDesde } = relacion;
  const { mesesDelPromedioAgricola, mesesDelPromedioGeneral, ...paraElDominio } = cifras;
  return {
    fechaDeFin: relacion.fechaDeFin,
    antiguedadDesde,
    prestaciones: politica.prestaciones,
    salarioMensualVigente: salarioMensualVigente(relacion),
    historial: historial.recibos.filter(({ hasta }) => hasta >= antiguedadDesde),
    pagos: historial.pagos.filter(({ hasta }) => hasta >= antiguedadDesde),
    goces: historial.goces.filter(({ hasta }) => hasta >= antiguedadDesde),
    provisionado: historial.provisionado,
    configuracion: configuracionDe(
      politica,
      esAgricola(relacion, politica) ? mesesDelPromedioAgricola : mesesDelPromedioGeneral,
    ),
    cifras: paraElDominio,
  };
}
