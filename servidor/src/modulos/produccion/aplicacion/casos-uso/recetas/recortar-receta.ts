import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../dominio/decimales.js';
import type { DatosDeVersion } from '../../../dominio/receta.js';
import type { RecetaDto, VistaDeRecetas } from '../../dto/receta.dto.js';

/** Sin `produccion.costos.ver` la receta sale sin sueldos ni gas. */
export function recetaParaVer(receta: RecetaDto, { verCostos }: VistaDeRecetas): RecetaDto {
  if (verCostos) return receta;
  return {
    ...receta,
    versiones: receta.versiones.map(({ manoDeObra: _mano, gastosIndirectos: _gastos, ...version }) => version),
  };
}

/**
 * Quien no ve costos no escribe sueldos ni gas: si los manda, se rechaza; si no, quedan los que ya había.
 * @throws AccesoDenegado.
 */
export function montosSegunLaVista(
  datos: DatosDeVersion,
  anterior: DatosDeVersion | null,
  { verCostos }: VistaDeRecetas,
): DatosDeVersion {
  if (verCostos) return datos;
  if (aCentavos(datos.manoDeObra) > 0n || aCentavos(datos.gastosIndirectos) > 0n) {
    throw new AccesoDenegado('No tiene permiso para escribir sueldos ni gas en la receta.');
  }
  return {
    ...datos,
    manoDeObra: anterior?.manoDeObra ?? '0',
    gastosIndirectos: anterior?.gastosIndirectos ?? '0',
  };
}
