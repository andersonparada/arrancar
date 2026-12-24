import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AutorizacionDeEmbargo, ContextoDeAutorizacion } from '../../puertos/puertos-de-embargos.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';

/** Una solicitud como la ve la bandeja: con los nombres y con lo que quien mira puede hacer con ella. */
export interface AutorizacionEnBandeja
  extends AutorizacionDeEmbargo, Omit<ContextoDeAutorizacion, 'resolucionRegistradaPor'> {
  /** La pidió quien mira: la puede retirar, no autorizar. */
  esMia: boolean;
  /** Quien mira registró la resolución que la sustenta: la autoriza otra persona. */
  registreLaResolucion: boolean;
  /** Una devolución autorizada y sin usar, que se puede dejar sin efecto. */
  sePuedeQuitar: boolean;
}

async function sinUsar(
  { devoluciones }: DependenciasDeEmbargos,
  { id, tipo, estado, monto }: AutorizacionDeEmbargo,
): Promise<boolean> {
  if (tipo !== 'devolver' || estado !== 'autorizada') return false;
  const autorizada = await devoluciones.autorizada(id);
  return !!autorizada && autorizada.disponibleCentavos >= aCentavos(monto ?? '0');
}

/** Suma a cada solicitud de quién es la orden, quién pidió y lo que quien mira puede hacer. */
export async function enLaBandeja(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  autorizaciones: readonly AutorizacionDeEmbargo[],
): Promise<AutorizacionEnBandeja[]> {
  const contextos = await dependencias.bandeja.contexto(autorizaciones);
  const resultado: AutorizacionEnBandeja[] = [];
  for (const autorizacion of autorizaciones) {
    const { resolucionRegistradaPor, ...contexto } = contextos.get(autorizacion.id)!;
    resultado.push({
      ...autorizacion,
      ...contexto,
      esMia: autorizacion.solicitadaPor === operador.usuarioId,
      registreLaResolucion: resolucionRegistradaPor === operador.usuarioId,
      sePuedeQuitar: await sinUsar(dependencias, autorizacion),
    });
  }
  return resultado;
}
