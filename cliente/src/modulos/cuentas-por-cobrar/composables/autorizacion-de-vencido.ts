import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiAutorizaciones, type AutorizacionConcedida } from '../servicios/autorizaciones.api';
import type { SalidaConVencidos } from '../servicios/lotes-vencidos.api';
import type { MotivoDeVencido } from './lotes-vencidos';

export interface CredencialesDeVencido {
  usuario: string;
  contrasena: string;
  motivo: MotivoDeVencido | null;
  motivoTexto: string;
}

/** Lo que se manda junto con la venta, la entrega o la descarga. */
export interface VencidoAutorizado {
  autorizacionDeLoteVencidoId: string;
  motivoDeLoteVencido: MotivoDeVencido | null;
  motivoDeLoteVencidoTexto: string | null;
}

export const motivoEscrito = ({ motivo, motivoTexto }: Pick<CredencialesDeVencido, 'motivo' | 'motivoTexto'>) => ({
  motivoDeLoteVencido: motivo,
  motivoDeLoteVencidoTexto: motivo === 'otro' ? motivoTexto.trim() : null,
});

/** La autorización de otra persona para exactamente esa salida; el servidor calcula la huella y el monto. */
export async function autorizarVencido(
  cajaId: string,
  salida: SalidaConVencidos,
  credenciales: CredencialesDeVencido,
): Promise<VencidoAutorizado & { concedida: AutorizacionConcedida }> {
  const motivo = motivoEscrito(credenciales);
  const { usuario, contrasena } = credenciales;
  const vencidos = { ...salida, ...motivo };
  const solicitud = { cajaId, accion: 'vender_lote_vencido' as const, monto: null, usuario, contrasena, vencidos };
  const concedida = await apiAutorizaciones.solicitar(solicitud);
  if (concedida.autoaprobada) usarAvisos().info('Quedó autorizada por usted: se anota como autoaprobada.');
  return { autorizacionDeLoteVencidoId: concedida.autorizacionId, ...motivo, concedida };
}
