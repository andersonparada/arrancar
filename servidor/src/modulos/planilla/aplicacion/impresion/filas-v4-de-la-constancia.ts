import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import type { LineaImprimible, PlanillaCitada } from '../dto/impresion.dto.js';
import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import { centavosDeLaCuenta, conSuUnidad, montoDe } from './escritura-de-la-cuenta.js';
import { filaDe, type FilaDeBoleta } from './fila-de-boleta.js';
import { lineaDelComputo } from './linea-del-computo.js';
import { ddmmaaaaConBarras } from './marcas-del-impreso.js';

/** `cantidad × precio` solo si redondeado al centavo da el importe de la línea. */
const daLaCuenta = (linea: LineaImprimible, cantidad: string | null, precio: string | null): boolean =>
  cantidad !== null && precio !== null && centavosDeLaCuenta(cantidad, precio) === montoDe(linea);

/** En las vacaciones, los días que se pagan; en aguinaldo y Bono 14, los días del período que se cuentan. */
function detalleDeLaPrestacion(linea: LineaImprimible, computo: ComputoDeFiniquitoDto): string {
  if (computo.prestacion !== 'vacaciones') {
    return computo.cerradoAlCorte ? '' : `${conSuUnidad(computo.diasComputados, 'día')} del período`;
  }
  const { diasPagados, salarioUsado } = computo;
  if (diasPagados === null) return '';
  const cuantos = conSuUnidad(diasPagados, 'día');
  return daLaCuenta(linea, diasPagados, salarioUsado) ? `${cuantos} × ${salarioUsado}` : cuantos;
}

/** La fila de una línea en la versión 4: nunca una multiplicación que no dé el monto; de un monto ajustado, nada. */
export const filaV4 =
  (computos: readonly ComputoDeFiniquitoDto[]) =>
  (linea: LineaImprimible): FilaDeBoleta => {
    const fila = filaDe(linea);
    if (linea.motivoDeAjuste !== null) return { ...fila, detalle: '' };
    const computo = computos.find((uno) => lineaDelComputo(uno, [linea]) !== undefined);
    if (computo !== undefined) return { ...fila, detalle: detalleDeLaPrestacion(linea, computo) };
    return daLaCuenta(linea, linea.cantidad, linea.valor) ? fila : { ...fila, detalle: '' };
  };

const laPlanilla = ({ tipo, numero, anio }: PlanillaCitada): string =>
  `la planilla ${tipo} ${numeroConAnio(numero, anio, '/')}`;

/** Dónde se le pagan los salarios hasta la fecha de fin: las planillas que de verdad traen su salario de esos días. */
export function dondeSePaganLosSalarios(fechaDeFin: string, planillas: readonly PlanillaCitada[]): string {
  const inicio = `Los salarios, séptimos y asuetos hasta el ${ddmmaaaaConBarras(fechaDeFin)} se pagan`;
  if (planillas.length === 0) return `${inicio} aparte, en la planilla de su período.`;
  return `${inicio} en ${planillas.map(laPlanilla).join(' y en ')}.`;
}
