import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { autorizarAnulacion } from '../autorizaciones/autorizar-anulacion.js';
import type { DependenciasDeNotasDeVenta } from './dependencias.js';
import type { NotaPreparada } from './preparar-la-nota.js';

/** Una rebaja sin mercadería baja la deuda: pasado lo configurado, sumando las de esa venta, la autoriza otra persona. */
export async function rebajaPideSegundaPersona(
  { notasSobreLaFactura, ajustes }: DependenciasDeNotasDeVenta,
  operador: Operador,
  { situacion, montoCentavos }: Pick<NotaPreparada, 'situacion' | 'montoCentavos'>,
): Promise<boolean> {
  const { rebajasCentavos } = await notasSobreLaFactura.sumas(situacion.factura.documentoDeLibroId!);
  return rebajasCentavos + montoCentavos > (await ajustes.montoDeRebajaSinAutorizacionCentavos(operador));
}

/** @throws AutorizacionRequerida, AutorizacionInvalida o AutorizacionRechazada. */
export async function exigirSegundaPersona(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  { preparada, autorizacionId }: { preparada: NotaPreparada; autorizacionId: string | null },
): Promise<void> {
  if (!preparada.revision.pideSegundaPersona) return;
  const { venta } = preparada.situacion;
  await autorizarAnulacion(dependencias, {
    ...{ operador, accion: 'rebajar_venta', referencia: venta.id, montoEnCentavos: preparada.montoCentavos },
    ...{ caja: { id: venta.cajaId, clase: venta.claseDeCaja }, autorizacionId, permisoDelPasado: null },
  });
}
