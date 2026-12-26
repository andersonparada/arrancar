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
  /** Una devolución o liberación autorizada y sin usar, que se puede dejar sin efecto. */
  sePuedeQuitar: boolean;
  /** Una devolución sin usar o por autorizar que ya no alcanza: lo retenido bajó (planilla anulada u otra orden). */
  sinDineroQueDevolver: boolean;
  /** Una liberación autorizada que dejó de servir: cambió a quién se entrega o la resolución. */
  yaNoSirve: boolean;
  /** Antes de retirarla se avisa: lo calculado mientras estaba pedida seguiría frenado (B3). */
  retirarDejaFrenado: boolean;
  /** Autorizó con la contraseña que le pusieron al crearlo, o no consta de dónde salió: se señala, no bloquea. */
  senaDeContrasena: 'inicial' | 'no_consta' | null;
}

async function senaDeContrasena(
  { contrasenas }: DependenciasDeEmbargos,
  { resueltaPor, resueltaEn, estado }: AutorizacionDeEmbargo,
): Promise<AutorizacionEnBandeja['senaDeContrasena']> {
  if (resueltaPor === null || (estado !== 'autorizada' && estado !== 'sin_efecto')) return null;
  const origen = await contrasenas.origenDe(resueltaPor, resueltaEn);
  return origen === 'inicial' || origen === 'no_consta' ? origen : null;
}

type DeLoAutorizado = Pick<AutorizacionEnBandeja, 'sePuedeQuitar' | 'sinDineroQueDevolver' | 'yaNoSirve'>;

const NADA: DeLoAutorizado = { sePuedeQuitar: false, sinDineroQueDevolver: false, yaNoSirve: false };

async function deLaLiberacion(
  { liberaciones }: DependenciasDeEmbargos,
  { id, estado }: AutorizacionDeEmbargo,
): Promise<DeLoAutorizado> {
  if (estado !== 'autorizada') return NADA;
  const sinUsar = (await liberaciones.pagado(id)) === 0;
  return { ...NADA, sePuedeQuitar: sinUsar, yaNoSirve: !(await liberaciones.sirve(id)) };
}

/** ¿Lo que esta devolución todavía puede sacar sigue retenido? */
async function yaNoAlcanza(devoluciones: DependenciasDeEmbargos['devoluciones'], descuentoId: string, porUsar: number) {
  return porUsar > 0 && (await devoluciones.devolvible(descuentoId)) < porUsar;
}

async function deLoAutorizado(
  dependencias: DependenciasDeEmbargos,
  autorizacion: AutorizacionDeEmbargo,
): Promise<DeLoAutorizado> {
  const { id, descuentoId, tipo, estado, monto } = autorizacion;
  const { devoluciones } = dependencias;
  if (tipo === 'liberar' || tipo === 'reasignar') return deLaLiberacion(dependencias, autorizacion);
  if (tipo !== 'devolver') return NADA;
  const pedido = aCentavos(monto ?? '0');
  if (estado === 'solicitada') {
    return { ...NADA, sinDineroQueDevolver: await yaNoAlcanza(devoluciones, descuentoId, pedido) };
  }
  const autorizada = estado === 'autorizada' ? await devoluciones.autorizada(id) : null;
  if (!autorizada) return NADA;
  return {
    ...NADA,
    sePuedeQuitar: autorizada.disponibleCentavos >= pedido,
    sinDineroQueDevolver: await yaNoAlcanza(devoluciones, descuentoId, autorizada.disponibleCentavos),
  };
}

/** Solo pesa al retirar un pedido de anular, o de terminar por error, propio y pendiente. */
async function dejariaFrenado(
  { autorizaciones }: DependenciasDeEmbargos,
  operador: Operador,
  { id, tipo, estado, solicitadaPor }: AutorizacionDeEmbargo,
): Promise<boolean> {
  if (estado !== 'solicitada' || solicitadaPor !== operador.usuarioId) return false;
  return (tipo === 'anular' || tipo === 'terminar_por_error') && (await autorizaciones.frenadoMientrasEstabaPedida(id));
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
      ...(await deLoAutorizado(dependencias, autorizacion)),
      retirarDejaFrenado: await dejariaFrenado(dependencias, operador, autorizacion),
      senaDeContrasena: await senaDeContrasena(dependencias, autorizacion),
    });
  }
  return resultado;
}
