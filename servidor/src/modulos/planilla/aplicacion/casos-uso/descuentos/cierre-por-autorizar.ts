import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoProgramado, PropiedadesDeDescuento } from '../../../dominio/descuento-programado.js';
import { ResolucionDeOtraOrden, ResolucionRequerida } from '../../../dominio/embargos/errores-de-embargo.js';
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
 * La resolución con que se termina: registrada en la ficha de esta orden (nombrarla no la levanta), que ordene cesar y
 * que ya rija. Anular no lleva ninguna.
 */
async function resolucionDelCierre(
  { resoluciones, reloj }: DependenciasDeCierrePorAutorizar,
  { operador, descuento, resolucionId }: Cierre,
): Promise<string | null> {
  const { id, estado } = descuento.instantanea();
  // Por error de registro no hay resolución que lo respalde.
  if (estado !== 'terminado' || descuento.instantanea().cierre?.causa === 'error_de_registro') return null;
  if (!resolucionId) throw new ResolucionRequerida();
  const resolucion = await resolucionDeLaOrden(resoluciones, { resolucionId, descuentoId: id.valor });
  if (resolucion.descuentoId !== id.valor) throw new ResolucionDeOtraOrden();
  exigirQueOrdeneCesar(resolucion, await reloj.hoy(operador));
  return resolucionId;
}

/**
 * Si cerrar a mano este embargo pide segunda persona (hay otra orden vigente o dinero sin entregar), lo deja solicitado.
 * Terminar pide siempre la resolución que ordena cesar, registrada en su ficha y que ya rija, aunque la cierre una sola
 * persona.
 * @returns el aviso si quedó por autorizar, en cuyo caso no se guarda nada en el descuento; vacío si se cierra ya.
 * @throws ResolucionRequerida, ResolucionDeOtraOrden, RecursoNoEncontrado (la resolución), ResolucionNoOrdenaCesar, ResolucionTodaviaNoRige o
 *   SolicitudYaPendiente.
 */
export async function cierrePorAutorizar(
  dependencias: DependenciasDeCierrePorAutorizar,
  cierre: Cierre,
): Promise<AvisoDePago[]> {
  const orden = cierre.descuento.instantanea();
  if (!esEmbargo(orden.clase)) return [];
  const nuevo = { estado: orden.estado, causa_del_cierre: orden.cierre?.causa ?? null };
  const porError = nuevo.causa_del_cierre === 'error_de_registro';
  const tipo = porError ? 'terminar_por_error' : TIPOS[orden.estado as keyof typeof TIPOS];
  const tipos = await dependencias.solicitudes.reglas.tiposPorAutorizar(orden.id.valor, nuevo);
  const resolucionId = await resolucionDelCierre(dependencias, cierre);
  if (!tipos.includes(tipo)) return [];
  const cambio = { anterior: { estado: 'vigente', causa_del_cierre: null }, nuevo };
  await dependencias.solicitudes.pedir({ ...ordenDe(orden), tipo, motivo: cierre.motivo, resolucionId, cambio });
  return [AVISO_POR_AUTORIZAR];
}
