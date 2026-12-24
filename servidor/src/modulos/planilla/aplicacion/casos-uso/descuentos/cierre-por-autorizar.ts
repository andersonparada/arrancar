import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoProgramado, PropiedadesDeDescuento } from '../../../dominio/descuento-programado.js';
import { ResolucionRequerida } from '../../../dominio/embargos/errores-de-embargo.js';
import { exigirQueOrdeneCesar } from '../../../dominio/embargos/resolucion.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { RepositorioDeResoluciones } from '../../puertos/puertos-de-embargos.js';
import { resolucionDeLaOrden } from '../embargos/resolucion-de-la-orden.js';
import { AVISO_POR_AUTORIZAR, type SolicitudesDeEmbargo } from '../embargos/solicitudes-de-embargo.js';

export interface DependenciasDeCierrePorAutorizar {
  solicitudes: SolicitudesDeEmbargo;
  resoluciones: RepositorioDeResoluciones;
  reloj: Reloj;
}

interface Cierre {
  operador: Operador;
  /** Ya cerrado en memoria; si pide segunda persona no se guarda. */
  descuento: DescuentoProgramado;
  motivo: string;
  resolucionId?: string | null | undefined;
}

const ordenDe = ({ id, empresaId, localidadId, grupoDePagoId }: PropiedadesDeDescuento) => ({
  empresaId: empresaId.valor,
  descuentoId: id.valor,
  localidadId,
  grupoDePagoId,
});

const TIPOS = { terminado: 'terminar', anulado: 'anular' } as const;

/**
 * La resolución que ordena terminar, si se eligió: nombra la orden, ordena cesar y ya rige. Anular no lleva ninguna.
 */
async function resolucionElegida(
  { resoluciones, reloj }: DependenciasDeCierrePorAutorizar,
  { operador, descuento, resolucionId }: Cierre,
): Promise<string | null> {
  const { id, estado } = descuento.instantanea();
  if (!resolucionId || estado !== 'terminado') return null;
  const resolucion = await resolucionDeLaOrden(resoluciones, { resolucionId, descuentoId: id.valor });
  exigirQueOrdeneCesar(resolucion, await reloj.hoy(operador));
  return resolucionId;
}

/**
 * Si cerrar a mano este embargo pide segunda persona (hay otra orden vigente o dinero sin entregar), lo deja solicitado.
 * Terminar pide además la resolución que ordena cesar, y que ya rija; si se elige una sin hacer falta, también se revisa.
 * @returns el aviso si quedó por autorizar, en cuyo caso no se guarda nada en el descuento; vacío si se cierra ya.
 * @throws ResolucionRequerida, RecursoNoEncontrado (la resolución), ResolucionNoOrdenaCesar, ResolucionTodaviaNoRige o
 *   SolicitudYaPendiente.
 */
export async function cierrePorAutorizar(
  dependencias: DependenciasDeCierrePorAutorizar,
  cierre: Cierre,
): Promise<AvisoDePago[]> {
  const orden = cierre.descuento.instantanea();
  if (!esEmbargo(orden.clase)) return [];
  const nuevo = { estado: orden.estado, causa_del_cierre: orden.cierre?.causa ?? null };
  const tipo = TIPOS[orden.estado as keyof typeof TIPOS];
  const tipos = await dependencias.solicitudes.reglas.tiposPorAutorizar(orden.id.valor, nuevo);
  const resolucionId = await resolucionElegida(dependencias, cierre);
  if (!tipos.includes(tipo)) return [];
  if (tipo === 'terminar' && !resolucionId) throw new ResolucionRequerida();
  const cambio = { anterior: { estado: 'vigente', causa_del_cierre: null }, nuevo };
  await dependencias.solicitudes.pedir({ ...ordenDe(orden), tipo, motivo: cierre.motivo, resolucionId, cambio });
  return [AVISO_POR_AUTORIZAR];
}
