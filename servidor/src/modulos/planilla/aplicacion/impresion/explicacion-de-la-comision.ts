import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LineaImprimible } from '../dto/impresion.dto.js';
import { conSuUnidad, montoDe, quetzales, type Explicacion } from './escritura-de-la-cuenta.js';
import { ddmmaaaaConBarras } from './marcas-del-impreso.js';

/**
 * Las dos líneas que acompañan a una comisión y no llevan cantidad: su asueto (la comisión entre los días trabajados,
 * CT art. 129) y la sexta parte del descanso. La base es la comisión, o lo pagado por asueto si la línea tiene su fecha.
 */

const ASUETO = 'ASUETO_COMIS';
const SEXTA_PARTE = 'SEPTIMO_COMIS';

function delAsueto(linea: LineaImprimible, base: number): Explicacion {
  const dias = linea.valor!;
  const entero = Math.abs(Math.round(base / Number(dias)) - montoDe(linea)) <= 1;
  const cuenta = `${quetzales(base)} de comisión ÷ ${conSuUnidad(dias, 'día')} trabajados`;
  const fecha = ddmmaaaaConBarras(linea.fechaDelAsueto!);
  return { detalle: '', nota: `Asueto del ${fecha}: ${cuenta}${entero ? '' : ', medio día'}` };
}

/** Nula si la línea no es de estas dos o no guarda con qué rehacer la cuenta. */
export function explicacionDeLaComision(linea: LineaImprimible): Explicacion | null {
  if (linea.origen !== 'sistema' || linea.base === null) return null;
  const base = aCentavos(linea.base);
  if (linea.codigo === ASUETO && linea.valor !== null && linea.fechaDelAsueto) return delAsueto(linea, base);
  if (linea.codigo !== SEXTA_PARTE) return null;
  const de = linea.fechaDelAsueto ? 'pagados por asueto' : 'de comisión';
  return { detalle: '', nota: `Sexta parte de ${quetzales(base)} ${de}` };
}
