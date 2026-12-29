import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoDeControl, type MotivoDeControlPedido } from '../../../dominio/motivo-y-fecha-de-venta.js';
import type { SolicitudDeEntrega } from '../../dto/venta.dto.js';
import type { DatosFiscalesDeLaEntrega, PedidoPorEntregar } from '../../puertos/puertos-de-pedidos.js';
import type { ConsultasParaVender } from '../../puertos/puertos-de-ventas.js';

/** El régimen, la inscripción y el motivo con que el pedido queda como venta. */
export interface FiscalDeLaEntrega extends DatosFiscalesDeLaEntrega {
  motivo: MotivoDeControlPedido;
}

export interface EntregaPorFechar {
  operador: Operador;
  solicitud: SolicitudDeEntrega;
  pedido: PedidoPorEntregar;
  fecha: string;
}

/**
 * «Pedido sin entrega» deja de valer al entregar, y una empresa que se inscribió después del pedido (o que lo tomó sin
 * motivo) también declara por qué es de control (CV-4).
 */
export const pideMotivoNuevo = (
  pedido: Pick<PedidoPorEntregar, 'motivoDeControl' | 'inscritaAlVender'>,
  inscrita: boolean,
): boolean =>
  pedido.motivoDeControl === 'pedido_sin_entrega' ||
  (inscrita && (!pedido.inscritaAlVender || pedido.motivoDeControl === null));

/** Si la pantalla debe exigir el motivo al entregar: solo a una empresa que hoy está inscrita (el servidor no lo pide si no). */
export const exigeMotivoAlEntregar = (
  pedido: Pick<PedidoPorEntregar, 'motivoDeControl' | 'inscritaAlVender'>,
  inscrita: boolean,
): boolean => inscrita && pideMotivoNuevo(pedido, inscrita);

function motivoDe({ solicitud, pedido }: EntregaPorFechar, inscrita: boolean): MotivoDeControlPedido {
  // Un pedido que se factura no es de control: no declara motivo.
  if (pedido.clase === 'formal') return { motivo: null, texto: null };
  if (!pideMotivoNuevo(pedido, inscrita)) {
    return { motivo: pedido.motivoDeControl, texto: pedido.motivoDeControlTexto };
  }
  const pedida = { motivo: solicitud.motivoDeControl, texto: solicitud.motivoDeControlTexto };
  return motivoDeControl(pedida, { inscrita });
}

/**
 * La venta nace el día de la entrega (§4.5): el régimen de IVA e ISR, la inscripción, la foto fiscal y el motivo son
 * los de ese día. El número, las líneas y los precios son los del pedido.
 * @throws MotivoDeControlObligatorio
 */
export async function fiscalDeLaEntrega(
  paraVender: ConsultasParaVender,
  entrega: EntregaPorFechar,
): Promise<FiscalDeLaEntrega> {
  const { operador, pedido, fecha } = entrega;
  const inscrita = await paraVender.estaInscrita(operador.empresaId);
  const { nit, nombre, regimenIva, regimenIsr } = await paraVender.fotoFiscalDeLaEmpresa(operador.empresaId, fecha);
  return {
    inscritaAlVender: inscrita,
    regimenIva,
    regimenIsr,
    fotoFiscal: { ...pedido.fotoFiscal, empresa: { nit, nombre }, inscrita },
    motivo: motivoDe(entrega, inscrita),
  };
}
