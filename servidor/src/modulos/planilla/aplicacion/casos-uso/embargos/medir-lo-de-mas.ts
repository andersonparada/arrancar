import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import { medirLoDeMas, type LineaDeMas } from '../../../dominio/embargos/de-mas.js';
import type { LineaPorRepartir } from '../../../dominio/embargos/lineas-por-devolver.js';
import type { RetencionesDeUnaPersona } from '../../../dominio/embargos/retencion.js';
import { AutorizacionDesactualizada } from '../../../dominio/embargos/errores-de-embargo.js';
import type { AutorizacionDeEmbargo } from '../../puertos/puertos-de-embargos.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';

export type DependenciasDeLoDeMas = Pick<DependenciasDeEmbargos, 'retenciones' | 'politicas' | 'devoluciones'>;

export interface RetencionesDeLaOrden {
  persona: RetencionesDeUnaPersona | null;
  beneficiarioDe: (lineaId: string) => string | null;
}

/** Lo retenido de la persona de la orden, leído dentro de la transacción en curso. */
export async function retencionesDeLaOrden(
  { retenciones }: Pick<DependenciasDeEmbargos, 'retenciones'>,
  descuentoId: string,
): Promise<RetencionesDeLaOrden> {
  const { personas, lineas } = await retenciones.leer({ conEmbargos: true });
  const persona = personas.find((otra) => otra.lineas.some((linea) => linea.descuentoId === descuentoId));
  return { persona: persona ?? null, beneficiarioDe: (lineaId) => lineas.get(lineaId)?.beneficiarioId ?? null };
}

interface PedidoDeMedida {
  descuentoId: string;
  /** La solicitud que se revisa: sus líneas no cuentan como ya devueltas. */
  autorizacionId?: string | undefined;
}

export interface LoDeMasMedido {
  lineas: LineaDeMas[];
  beneficiarioDe: RetencionesDeLaOrden['beneficiarioDe'];
}

export async function loDeMasDe(
  dependencias: DependenciasDeLoDeMas,
  operador: Operador,
  { descuentoId, autorizacionId }: PedidoDeMedida,
): Promise<LoDeMasMedido> {
  const { politicas, devoluciones } = dependencias;
  const { persona, beneficiarioDe } = await retencionesDeLaOrden(dependencias, descuentoId);
  if (!persona) return { lineas: [], beneficiarioDe };
  const siempre = await politicas.frenaSiempreLosAlimentos(operador);
  const suyas = autorizacionId ? await devoluciones.lineasDe(autorizacionId) : [];
  const propias = autorizacionId
    ? new Map(suyas.map(({ lineaDeReciboId, monto }) => [lineaDeReciboId, monto]))
    : undefined;
  return { lineas: medirLoDeMas(persona, { descuentoId, siempre, propias }), beneficiarioDe };
}

const embargosDe = ({ lineas }: RetencionesDeUnaPersona): string[] => [
  ...new Set(lineas.filter(({ clase }) => esEmbargo(clase)).map(({ descuentoId }) => descuentoId)),
];

/** Lo de más de todas las órdenes de embargo, leyendo lo retenido una sola vez. */
export async function loDeMasDeTodas(
  { retenciones, politicas }: Pick<DependenciasDeEmbargos, 'retenciones' | 'politicas'>,
  operador: Operador,
): Promise<LineaDeMas[]> {
  const { personas } = await retenciones.leer({ conEmbargos: true });
  if (personas.length === 0) return [];
  const siempre = await politicas.frenaSiempreLosAlimentos(operador);
  return personas.flatMap((persona) =>
    embargosDe(persona).flatMap((descuentoId) => medirLoDeMas(persona, { descuentoId, siempre })),
  );
}

/** Las líneas devolvibles de una causa, como se piden. */
export function lineasDeLaCausa(lineas: readonly LineaDeMas[], causa: LineaDeMas['causa']): LineaPorRepartir[] {
  return lineas
    .filter((linea) => linea.causa === causa && linea.devolvible > 0)
    .map(({ lineaId, devolvible, retenido, correcto, rehecho }) => ({
      lineaDeReciboId: lineaId,
      devolvible,
      retenido,
      correcto: correcto ?? 0,
      rehecho,
    }));
}

/** Lo pedido como retenido de más sigue siéndolo, medido otra vez. @throws AutorizacionDesactualizada */
export async function exigirQueSigaDeMas(
  dependencias: DependenciasDeLoDeMas,
  operador: Operador,
  { id, descuentoId, causa }: AutorizacionDeEmbargo,
): Promise<void> {
  const { lineas } = await loDeMasDe(dependencias, operador, { descuentoId, autorizacionId: id });
  const hoy = new Map(lineasDeLaCausa(lineas, causa!).map((linea) => [linea.lineaDeReciboId, linea.devolvible]));
  const pedidas = await dependencias.devoluciones.lineasDe(id);
  if (pedidas.some(({ lineaDeReciboId, monto }) => monto > (hoy.get(lineaDeReciboId) ?? 0))) {
    throw new AutorizacionDesactualizada();
  }
}
