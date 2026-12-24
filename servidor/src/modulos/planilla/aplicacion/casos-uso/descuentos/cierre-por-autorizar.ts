import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoProgramado, PropiedadesDeDescuento } from '../../../dominio/descuento-programado.js';
import { ResolucionRequerida } from '../../../dominio/embargos/errores-de-embargo.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { RepositorioDeResoluciones } from '../../puertos/puertos-de-embargos.js';
import { resolucionDeLaOrden } from '../embargos/resolucion-de-la-orden.js';
import { AVISO_POR_AUTORIZAR, type SolicitudesDeEmbargo } from '../embargos/solicitudes-de-embargo.js';

export interface DependenciasDeCierrePorAutorizar {
  solicitudes: SolicitudesDeEmbargo;
  resoluciones: RepositorioDeResoluciones;
}

interface Cierre {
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
 * Si cerrar a mano este embargo pide segunda persona (hay otra orden vigente o dinero sin entregar), lo deja solicitado.
 * Terminar pide además la resolución que lo ordena.
 * @returns el aviso si quedó por autorizar, en cuyo caso no se guarda nada en el descuento; vacío si se cierra ya.
 * @throws ResolucionRequerida, RecursoNoEncontrado (la resolución) o SolicitudYaPendiente.
 */
export async function cierrePorAutorizar(
  { solicitudes, resoluciones }: DependenciasDeCierrePorAutorizar,
  { descuento, motivo, resolucionId }: Cierre,
): Promise<AvisoDePago[]> {
  const orden = descuento.instantanea();
  if (!esEmbargo(orden.clase)) return [];
  const nuevo = { estado: orden.estado, causa_del_cierre: orden.cierre?.causa ?? null };
  const tipo = TIPOS[orden.estado as keyof typeof TIPOS];
  const tipos = await solicitudes.reglas.tiposPorAutorizar(orden.id.valor, nuevo);
  if (!tipos.includes(tipo)) return [];
  if (tipo === 'terminar') {
    if (!resolucionId) throw new ResolucionRequerida();
    await resolucionDeLaOrden(resoluciones, { resolucionId, descuentoId: orden.id.valor });
  }
  await solicitudes.pedir({
    ...ordenDe(orden),
    tipo,
    motivo,
    resolucionId: tipo === 'terminar' ? resolucionId : null,
    cambio: { anterior: { estado: 'vigente', causa_del_cierre: null }, nuevo },
  });
  return [AVISO_POR_AUTORIZAR];
}
