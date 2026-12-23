import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LineaCapitalizable } from '../../../dominio/linea-capitalizable.js';
import type { FechaDeInicioContable } from '../../puertos/fecha-de-inicio-contable.js';
import type { PreferenciasDeSalidas } from '../../puertos/preferencias-de-salidas.js';

export const AVISO_DE_NOTA_SIN_MARCA =
  'Esta nota de crédito rebajó el gasto, no el activo. Puede aplicarla; avise a su contador para que revise la cuenta';

interface Lectores {
  inicioContable: FechaDeInicioContable;
  preferencias: PreferenciasDeSalidas;
}

/** Una vez por operación, si entre las líneas hay una nota sin marca de activo fijo y alguien la va a contabilizar. */
export async function avisosDeNotaSinMarca(
  { inicioContable, preferencias }: Lectores,
  operador: Operador,
  lineas: Iterable<LineaCapitalizable>,
): Promise<string[]> {
  const sinMarca = [...lineas].some((linea) => linea.tipoDeDocumento === 'nota_de_credito' && !linea.esActivoFijo);
  if (!sinMarca || !(await inicioContable.obtener(operador))) return [];
  return (await preferencias.avisaNotaSinMarca(operador)) ? [AVISO_DE_NOTA_SIN_MARCA] : [];
}
