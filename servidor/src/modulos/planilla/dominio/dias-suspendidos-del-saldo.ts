import { SaldoInicialInvalido } from './errores-de-saldo-inicial.js';
import { inicioDelPeriodoDeLaPrestacion } from './calculo/finiquito/fechas.js';
import { diasDelPeriodo } from './periodos-de-planilla.js';
import type { DatosDeSaldoInicial } from './saldo-inicial.js';

/** Los días suspendidos que se declaran, con la prestación cuyo período acotan y cómo se nombran. */
const DECLARADOS = [
  { campo: 'diasSuspendidosDesdeDic', prestacion: 'aguinaldo', nombre: 'Días suspendidos desde diciembre' },
  { campo: 'diasSuspendidosDesdeJul', prestacion: 'bono_14', nombre: 'Días suspendidos desde julio' },
] as const;

/** Las suspensiones se cuentan en días calendario completos (PL-20a). */
export const DIAS_CON_DECIMALES = 'Escriba días completos, sin decimales';

export const sonDiasCompletos = (dias: string): boolean => Number.isInteger(Number(dias));

/** De cuándo corre la antigüedad de la relación y hasta dónde llega el saldo. */
export interface LimitesDelSaldo {
  antiguedadDesde: string;
  fechaDeCorte: string;
}

/**
 * Los días suspendidos declarados son enteros y no pasan de los días que hay entre el inicio del período de la prestación (o el de la
 * relación, si es posterior) y el corte, ambos incluidos (PL-20a). `null` es «sin declarar» y no se revisa.
 * @throws SaldoInicialInvalido si declaran más días de los posibles o días con decimales.
 */
export function exigirDiasSuspendidosPosibles(datos: DatosDeSaldoInicial, limites: LimitesDelSaldo): void {
  const { antiguedadDesde, fechaDeCorte } = limites;
  for (const { campo, prestacion, nombre } of DECLARADOS) {
    const declarados = datos[campo];
    if (declarados === null) continue;
    if (!sonDiasCompletos(declarados)) throw new SaldoInicialInvalido(`${DIAS_CON_DECIMALES} en «${nombre}».`);
    const inicio = inicioDelPeriodoDeLaPrestacion(prestacion, fechaDeCorte);
    const desde = inicio > antiguedadDesde ? inicio : antiguedadDesde;
    const posibles = desde > fechaDeCorte ? 0 : diasDelPeriodo({ desde, hasta: fechaDeCorte });
    if (Number(declarados) > posibles) {
      const fecha = (texto: string): string => texto.split('-').reverse().join('/');
      throw new SaldoInicialInvalido(
        `«${nombre}» no puede pasar de ${posibles}: son los días entre el ${fecha(desde)} y el corte (${fecha(fechaDeCorte)}).`,
      );
    }
  }
}
