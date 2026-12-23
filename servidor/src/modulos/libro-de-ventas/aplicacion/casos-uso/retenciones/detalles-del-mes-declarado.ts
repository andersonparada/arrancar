import { esAnteriorAlInicio } from '../../../dominio/retenciones/periodo-de-aplicacion.js';
import type { DestinoDeUnaRetencion } from '../../../dominio/retenciones/plan-de-la-constancia.js';
import type { ControlDePeriodosParaVentas } from '../../puertos/puertos-de-documentos.js';

/** Los meses sin repetir, de menor a mayor, sin los anteriores a la fecha de inicio (Arrancar no los declara). */
export const mesesPorRevisar = (meses: readonly (string | null)[], inicio: string | null): string[] =>
  [...new Set(meses)].filter((mes): mes is string => mes !== null && !esAnteriorAlInicio(mes, inicio)).sort();

/** Los declarados entre todos los meses posibles, leídos sin bloquear. */
async function declaradosEntre(control: ControlDePeriodosParaVentas, meses: readonly string[]) {
  const declarados: { periodo: string; bloquea: boolean }[] = [];
  for (const periodo of meses) {
    const estado = await control.estadoDe(periodo, false);
    if (estado.declarado) declarados.push({ periodo, bloquea: estado.bloquea });
  }
  return declarados;
}

const mesesDeCadaRetencion = (destinos: readonly DestinoDeUnaRetencion[]) =>
  destinos.map(({ retencion, meses }) => ({
    retencionId: retencion.id,
    mesDeLaFactura: meses.deLaFactura,
    mesDeLaConstancia: meses.deLaConstancia,
    mesDeLaRegla: meses.deLaRegla,
  }));

/** Lo que la pantalla necesita para preguntar en qué mes restar (`periodo_de_aplicacion_declarado`). */
export async function detallesDelMesDeclarado(
  control: ControlDePeriodosParaVentas,
  destinos: readonly DestinoDeUnaRetencion[],
  { razon, inicio }: { razon: 'elegir' | 'reabrir'; inicio: string | null },
) {
  const posibles = destinos.flatMap(({ meses, periodo }) => [
    meses.deLaFactura,
    meses.deLaConstancia,
    meses.deLaRegla,
    periodo,
  ]);
  return {
    razon,
    retenciones: mesesDeCadaRetencion(destinos),
    declarados: await declaradosEntre(control, mesesPorRevisar(posibles, inicio)),
  };
}
