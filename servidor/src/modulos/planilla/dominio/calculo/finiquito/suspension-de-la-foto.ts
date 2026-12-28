import type { ComputoDeFiniquito, MetodoDeComputo } from './tipos.js';
import type { SuspensionDelPeriodo } from './suspension-del-periodo.js';

type Parametros = ComputoDeFiniquito['parametros'];

/**
 * Los días suspendidos del período para explicar la cifra, con cualquier método. Van en claves propias: la constancia del
 * finiquito y los avisos leen otras, que solo se guardan cuando cambian el cálculo.
 */
export const fotoDeLosSuspendidos = ({ dias, sinDeclarar }: SuspensionDelPeriodo): Parametros => ({
  suspendidosDelPeriodo: dias,
  ...(sinDeclarar && { suspensionPorDeclarar: true }),
});

/** Lo que una foto anterior a esas claves deja saber; `null` si no guardó los días. */
function suspendidosDeAntes(metodo: MetodoDeComputo, parametros: Parametros): number | null {
  const guardados = parametros['diasSuspendidos'] ?? parametros['diasSuspendidosSinCorregir'];
  if (guardados !== undefined) return Number(guardados);
  // Con doceava siempre se guardaron: si no están, fueron cero.
  return metodo === 'doceava' ? 0 : null;
}

/** Los días suspendidos que dice la foto de un cómputo y si faltan por declarar. */
export function suspensionDeLaFoto(metodo: MetodoDeComputo, parametros: Parametros) {
  const dias = parametros['suspendidosDelPeriodo'];
  return {
    suspendidosDelPeriodo: dias === undefined ? suspendidosDeAntes(metodo, parametros) : Number(dias),
    suspensionPorDeclarar:
      parametros['suspensionPorDeclarar'] === true || parametros['diasSuspendidosSinDeclarar'] === true,
  };
}
