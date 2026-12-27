import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { enLaBandeja } from './autorizaciones-en-la-bandeja.js';

export interface CambioDeClase {
  de: string;
  a: string;
  autorizadoEl: string;
  pidio: string;
  autorizo: string | null;
}

/** Las correcciones de clase ya autorizadas de una orden, la primera primero. */
export async function cambiosDeClase(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  descuentoId: string,
): Promise<CambioDeClase[]> {
  const autorizadas = await dependencias.autorizaciones.listar('autorizada');
  const suyas = autorizadas.filter((una) => una.descuentoId === descuentoId && una.tipo === 'corregir_clase');
  const conNombres = await enLaBandeja(dependencias, operador, suyas);
  return conNombres
    .map(({ cambio, resueltaEn, solicitadaPorNombre, resueltaPorNombre }) => ({
      de: String(cambio!.anterior.clase),
      a: String(cambio!.nuevo.clase),
      autorizadoEl: resueltaEn!,
      pidio: solicitadaPorNombre,
      autorizo: resueltaPorNombre,
    }))
    .sort((uno, otro) => uno.autorizadoEl.localeCompare(otro.autorizadoEl));
}
