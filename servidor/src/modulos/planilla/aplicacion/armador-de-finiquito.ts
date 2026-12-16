import type {
  CifrasDeFiniquito,
  ConfiguracionDeFiniquito,
  EntradaDeFiniquito,
} from '../dominio/calculo/finiquito/tipos.js';
import { provisionadoDeLaCadena } from '../dominio/calculo/finiquito/provisionado.js';
import type {
  CondicionDeSalario,
  HistorialDeLaPersona,
  PoliticaDeFiniquito,
  RelacionPorLiquidar,
} from './puertos/puertos-de-finiquito.js';

/** Las cifras de la ley que lee el finiquito, con los dos promedios de las vacaciones (CT art. 134). */
export interface CifrasLeidasParaElFiniquito extends CifrasDeFiniquito {
  mesesDelPromedioAgricola: number;
  mesesDelPromedioGeneral: number;
}

/** El salario mensual solo si se paga por mes o por quincena; con jornal, destajo, mixto o por día u hora, no hay fijo. */
function salarioMensualDe(condicion: Pick<CondicionDeSalario, 'tipoDePago' | 'unidadDelSalario' | 'salarioBase'>) {
  const { tipoDePago, unidadDelSalario: unidad, salarioBase } = condicion;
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
    periodoAnterior: politica.periodoAnterior,
    divisorAnual: politica.divisorAnual,
    mesesDelPromedioDeVacaciones,
  };
}

/**
 * El historial recortado a la cadena de antigüedad: lo anterior a ella no cuenta (§23.7.4). Con el saldo inicial
 * descartado (su corte es anterior a la antigüedad), también se descartan sus provisiones.
 */
function historialDeLaCadena(historial: HistorialDeLaPersona, antiguedadDesde: string) {
  const dentro = ({ hasta }: { hasta: string }) => hasta >= antiguedadDesde;
  const saldo = historial.saldoInicial;
  const saldoEntra = saldo !== undefined && saldo.fechaDeCorte >= antiguedadDesde;
  return {
    ...(saldoEntra ? { saldoInicial: saldo } : {}),
    historial: historial.recibos.filter(dentro),
    pagos: historial.pagos.filter(dentro),
    goces: historial.goces.filter(dentro),
    provisionado:
      historial.provisionado ??
      provisionadoDeLaCadena({
        lineas: historial.provisiones,
        desde: antiguedadDesde,
        alCorte: saldoEntra ? historial.provisionesDelSaldo : undefined,
      }),
  };
}

/**
 * La entrada del finiquito de una relación: su historial recortado a la **cadena de antigüedad** (los recibos, pagos y
 * goces de una relación anterior que cortó la antigüedad no cuentan, §23.7.4), el salario de cada condición con su fecha,
 * las reglas de la empresa y las cifras de la ley.
 */
export function entradaDeFiniquito(
  relacion: RelacionPorLiquidar,
  datos: { historial: HistorialDeLaPersona; politica: PoliticaDeFiniquito; cifras: CifrasLeidasParaElFiniquito },
): EntradaDeFiniquito {
  const { politica, cifras } = datos;
  const { mesesDelPromedioAgricola, mesesDelPromedioGeneral, ...paraElDominio } = cifras;
  const meses = esAgricola(relacion, politica) ? mesesDelPromedioAgricola : mesesDelPromedioGeneral;
  return {
    fechaDeFin: relacion.fechaDeFin,
    antiguedadDesde: relacion.antiguedadDesde,
    prestaciones: politica.prestaciones,
    salarioMensualVigente: salarioMensualDe(relacion),
    salariosPorFecha: [...relacion.condicionesDeLaCadena, ...relacion.condiciones].map((condicion) => ({
      desde: condicion.vigenteDesde,
      salarioMensual: salarioMensualDe(condicion),
    })),
    ...historialDeLaCadena(datos.historial, relacion.antiguedadDesde),
    configuracion: configuracionDe(politica, meses),
    cifras: paraElDominio,
  };
}
