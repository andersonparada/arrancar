import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AutorizacionDesactualizada } from '../../../dominio/embargos/errores-de-embargo.js';
import { pagoDeTraslados } from '../../../dominio/embargos/pago-de-traslados.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { ReasignacionPorPagar } from '../../puertos/puertos-de-retenciones.js';
import { medirReasignable } from '../embargos/medir-reasignable.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';
import type { LoPedido } from './preparar-lo-pedido.js';
import type { SolicitudDePagoDeRetencion } from './salida-del-dinero.js';

/** Bajo el candado, el traslado todavía cabe: entre autorizar y pagar pudo llegar otra orden. */
async function exigirQueCabe(
  { traslados }: DependenciasDeRetenciones,
  operador: Operador,
  { autorizacionId, resolucionId, lineaId, descuentoId, montoCentavos }: ReasignacionPorPagar,
): Promise<void> {
  const resolucion = await traslados.resoluciones.obtener(resolucionId);
  if (!resolucion) throw new RecursoNoEncontrado('La resolución');
  const sinEste = { autorizacionId, montoCentavos };
  const pedido = { lineaDeReciboId: lineaId, destinoId: descuentoId, resolucion, sinEste };
  if (montoCentavos > (await medirReasignable(traslados, operador, pedido))) throw new AutorizacionDesactualizada();
}

/** Los traslados pedidos, leídos otra vez con los candados de sus órdenes y líneas. */
async function bajoCandados(
  { lector, pagos }: DependenciasDeRetenciones,
  reasignaciones: readonly string[],
): Promise<ReasignacionPorPagar[]> {
  const ids = new Set(reasignaciones);
  const elegidos = async () =>
    (await lector.reasignacionesPorPagar()).filter(({ autorizacionId }) => ids.has(autorizacionId));
  const vistos = await elegidos();
  if (vistos.length !== ids.size) throw new RecursoNoEncontrado('El traslado');
  await pagos.bloquear({
    descuentoIds: vistos.map(({ descuentoId }) => descuentoId),
    lineaIds: vistos.map(({ lineaId }) => lineaId),
  });
  const otraVez = await elegidos();
  if (otraVez.length !== ids.size) throw new AutorizacionDesactualizada();
  return otraVez;
}

/**
 * El pago de lo que pasó a una misma orden: va aparte, al receptor de ella.
 * @throws RecursoNoEncontrado, PagoDeRetencionInvalido o AutorizacionDesactualizada; lo demás lo dice la base.
 */
export async function prepararTraslados(
  dependencias: DependenciasDeRetenciones,
  operador: Operador,
  { solicitud, vista }: { solicitud: SolicitudDePagoDeRetencion; vista: VistaDeDescuentos },
): Promise<LoPedido> {
  if (!vista.verEmbargos) throw new RecursoNoEncontrado('El traslado');
  const bajoCandado = await bajoCandados(dependencias, solicitud.reasignaciones ?? []);
  for (const traslado of bajoCandado) await exigirQueCabe(dependencias, operador, traslado);
  const { localidadId, grupoDePagoId } = bajoCandado[0]!;
  return {
    preparado: pagoDeTraslados(bajoCandado),
    ubicacion: { localidadId, grupoDePagoId },
    planillaIds: [...new Set(bajoCandado.map(({ planillaId }) => planillaId))],
    avisos: [],
  };
}
