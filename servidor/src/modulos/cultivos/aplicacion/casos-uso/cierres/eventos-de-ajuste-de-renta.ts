import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { AjusteDeRentaAnulado, RentaAjustadaAlCerrar } from '../../../dominio/eventos-de-cierres.js';
import type { AjusteDeRentaNuevo } from '../../puertos/cierres.js';
import { baseDeEventoDe } from './dependencias-de-cierres.js';
import type { CierrePreparado } from './preparar-cierre.js';
import type { RevisorDeRentaDelCierre } from './revisor-de-renta-del-cierre.js';

type Ajuste = Pick<AjusteDeRentaNuevo, 'contratoId' | 'articuloId' | 'cantidad' | 'montoCentavos'>;

/** La baja a cero no mueve nada: no se anuncia. */
const conMonto = <T extends Ajuste>(ajustes: readonly T[]) => ajustes.filter((a) => a.montoCentavos !== 0);

function datosDe(
  ajuste: Ajuste,
  entrada: { ciclo: Ciclo; fecha: string; ajusteId: string; arrendadorTerceroId: string | null },
) {
  const { contratoId, articuloId, cantidad, montoCentavos } = ajuste;
  const { ciclo, fecha, ajusteId, arrendadorTerceroId } = entrada;
  return {
    ...baseDeEventoDe(ciclo, fecha),
    ...{ ajusteId, contratoId, articuloId, cantidad, montoCentavos, arrendadorTerceroId },
  };
}

/** Un evento por cada ajuste de renta con monto que dejó el cierre, con el arrendador de su contrato. */
export async function ajustesDeRentaDelCierre(
  renta: RevisorDeRentaDelCierre,
  operador: Operador,
  entrada: { ciclo: Ciclo; preparado: CierrePreparado; idsDeAjustes: readonly string[] },
): Promise<RentaAjustadaAlCerrar[]> {
  const { ciclo, preparado, idsDeAjustes } = entrada;
  const numerados = preparado.ajustesDeRenta.map((ajuste, indice) => ({
    ...ajuste,
    ajusteId: idsDeAjustes[indice] as string,
  }));
  const eventos: RentaAjustadaAlCerrar[] = [];
  for (const ajuste of conMonto(numerados)) {
    const arrendadorTerceroId = await renta.arrendadorDe(operador, ajuste.contratoId);
    const datos = datosDe(ajuste, { ciclo, fecha: preparado.fecha, ajusteId: ajuste.ajusteId, arrendadorTerceroId });
    eventos.push(new RentaAjustadaAlCerrar(datos));
  }
  return eventos;
}

/** La reapertura anuncia la anulación de cada ajuste del cierre, con la fecha de este. */
export function ajustesDeRentaAnulados(
  ajustes: readonly AjusteDeRentaNuevo[],
  entrada: { ciclo: Ciclo; fecha: string },
): AjusteDeRentaAnulado[] {
  return conMonto(ajustes).map(
    (ajuste) =>
      new AjusteDeRentaAnulado(datosDe(ajuste, { ...entrada, ajusteId: ajuste.id, arrendadorTerceroId: null })),
  );
}
