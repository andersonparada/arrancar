import { createHash } from 'node:crypto';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import { LineaSinAprobar } from '../../../dominio/embargos/errores-de-liberacion.js';
import type { AutorizacionDeEmbargo, ResolucionRegistrada } from '../../puertos/puertos-de-embargos.js';
import type { ReceptorDeLaOrden } from '../../puertos/puertos-de-liberaciones.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { medirLiberable, type LineaLiberable } from './medir-liberable.js';

/** Lo que ve quien va a autorizar una liberación o un traslado, con el resumen que devuelve al hacerlo. */
export interface LoRevisado extends Omit<ReceptorDeLaOrden, 'fijadoPor' | 'beneficiarioId'> {
  /** Lo retenido después del cese: está en disputa por la propia orden. */
  trasElCese: boolean;
  /** El período del recibo del que sale el dinero: quien autoriza confirma que la resolución lo alcanza. */
  periodoDesde: string;
  periodoHasta: string;
  otrasOrdenes: { descuentoId: string; registradaPorNombre: string | null }[];
  huellaDeLoRevisado: string;
  /** En un traslado, a quién pertenece la orden que recibe: a él se le paga. */
  beneficiarioNombre?: string | null;
}

export interface LiberacionMedida {
  revisado: LoRevisado;
  resolucion: ResolucionRegistrada;
  medida: LineaLiberable;
}

async function demasOrdenes({ consultas }: DependenciasDeEmbargos, descuentoId: string): Promise<string[]> {
  const { trabajadorId } = await consultas.obtener(descuentoId);
  const todas = await consultas.listar({ trabajadorId });
  return todas
    .filter((orden) => esEmbargo(orden.clase) && orden.id !== descuentoId)
    .map(({ id }) => id)
    .sort();
}

/** SHA-256 de lo que decide a dónde va el dinero y por qué (§43.16, paso 6a). */
function huellaDe(receptor: ReceptorDeLaOrden, resto: readonly unknown[]): string {
  const { entregaOrdenada, receptorOrdenado, cuentaDeEntrega, beneficiarioId, fijadoPor } = receptor;
  const vistos = [entregaOrdenada, receptorOrdenado, cuentaDeEntrega, beneficiarioId, fijadoPor, ...resto];
  return createHash('sha256').update(JSON.stringify(vistos)).digest('hex');
}

/**
 * Lo que hoy se revisa de una solicitud de liberar, medido dentro de la transacción en curso.
 * @throws RecursoNoEncontrado o LineaSinAprobar.
 */
export async function liberacionMedida(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  { descuentoId, resolucionId, lineaDeReciboId, monto }: AutorizacionDeEmbargo,
): Promise<LiberacionMedida> {
  const { resoluciones, liberaciones } = dependencias;
  const resolucion = await resoluciones.obtener(resolucionId!);
  if (!resolucion) throw new RecursoNoEncontrado('La resolución');
  const pedido = { lineaDeReciboId: lineaDeReciboId!, resolucion };
  const medida = await medirLiberable(dependencias, operador, pedido);
  const receptor = await liberaciones.receptorDe(descuentoId);
  const otras = await demasOrdenes(dependencias, descuentoId);
  const nombres = await liberaciones.registradores(otras);
  const { trasElCese, periodoDesde, periodoHasta } = medida.linea;
  const { fijadoPor: _fijadoPor, beneficiarioId: _beneficiarioId, ...visible } = receptor;
  const revisado: LoRevisado = {
    ...visible,
    trasElCese,
    periodoDesde,
    periodoHasta,
    otrasOrdenes: otras.map((id) => ({ descuentoId: id, registradaPorNombre: nombres.get(id) ?? null })),
    huellaDeLoRevisado: huellaDe(receptor, [monto, resolucion, otras, trasElCese]),
  };
  return { revisado, resolucion, medida };
}

/**
 * Lo que hoy se revisa de una solicitud de pasar lo retenido a otra orden: la entrega es la de la orden que recibe.
 * @throws RecursoNoEncontrado o LineaSinAprobar.
 */
export async function trasladoRevisado(
  dependencias: DependenciasDeEmbargos,
  { descuentoId, ordenDestinoId, resolucionId, lineaDeReciboId, monto }: AutorizacionDeEmbargo,
): Promise<LoRevisado> {
  const { resoluciones, liberaciones, retenciones, consultas } = dependencias;
  const resolucion = await resoluciones.obtener(resolucionId!);
  if (!resolucion) throw new RecursoNoEncontrado('La resolución');
  const { personas } = await retenciones.leer({ conEmbargos: true });
  const linea = personas.flatMap(({ lineas }) => lineas).find(({ lineaId }) => lineaId === lineaDeReciboId);
  if (!linea) throw new LineaSinAprobar();
  const receptor = await liberaciones.receptorDe(ordenDestinoId!);
  const otras = await demasOrdenes(dependencias, descuentoId);
  const nombres = await liberaciones.registradores(otras);
  const { periodoDesde, periodoHasta } = linea;
  const { fijadoPor: _fijadoPor, beneficiarioId: _beneficiarioId, ...visible } = receptor;
  return {
    ...visible,
    beneficiarioNombre: (await consultas.obtener(ordenDestinoId!)).beneficiario?.nombre ?? null,
    trasElCese: false,
    periodoDesde,
    periodoHasta,
    otrasOrdenes: otras.map((id) => ({ descuentoId: id, registradaPorNombre: nombres.get(id) ?? null })),
    huellaDeLoRevisado: huellaDe(receptor, [monto, resolucion, ordenDestinoId, otras, periodoDesde]),
  };
}
