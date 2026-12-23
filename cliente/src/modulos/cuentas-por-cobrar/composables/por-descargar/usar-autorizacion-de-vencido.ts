import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAutorizaciones } from '../../servicios/autorizaciones.api';
import type { LineaPorDescargar } from '../../servicios/por-descargar.api';
import type { Credenciales } from '../cobro-en-curso';
import { hashDeLaOperacion } from '../hash-de-autorizacion';

export interface VencidoAutorizado {
  autorizacionDeLoteVencidoId: string;
  motivoDeLoteVencido: string;
}

/** La autorización de una persona con permiso para la línea y ese lote vencido. */
async function solicitar(
  { cajaId, lineaId }: LineaPorDescargar,
  { usuario, contrasena, motivo }: Credenciales,
): Promise<VencidoAutorizado> {
  const accion = 'vender_lote_vencido' as const;
  const hashDeOperacion = await hashDeLaOperacion({ accion, cajaId, referencia: lineaId, monto: null });
  const solicitud = { cajaId, accion, monto: null, hashDeOperacion, usuario, contrasena };
  const concedida = await apiAutorizaciones.solicitar(solicitud);
  if (concedida.autoaprobada) usarAvisos().info('Quedó autorizada por usted: se anota como autoaprobada.');
  return { autorizacionDeLoteVencidoId: concedida.autorizacionId, motivoDeLoteVencido: motivo?.trim() ?? '' };
}

/**
 * Pide a otra persona que autorice sacar el lote vencido de una línea. `pedir` abre la ventana y devuelve la
 * autorización (de un solo uso, ligada a esa línea), o `null` si se cerró.
 */
export function usarAutorizacionDeVencido() {
  const linea = ref<LineaPorDescargar | null>(null);
  const { enviando, errores, enviar } = usarFormulario();
  let terminar: ((autorizado: VencidoAutorizado | null) => void) | null = null;

  function cerrarCon(autorizado: VencidoAutorizado | null): void {
    linea.value = null;
    terminar?.(autorizado);
    terminar = null;
  }

  function pedir(deLaLinea: LineaPorDescargar): Promise<VencidoAutorizado | null> {
    linea.value = deLaLinea;
    errores.value = {};
    return new Promise((resolver) => (terminar = resolver));
  }

  async function autorizar(credenciales: Credenciales): Promise<void> {
    const actual = linea.value;
    if (actual) await enviar(async () => cerrarCon(await solicitar(actual, credenciales)));
  }

  return { linea, enviando, errores, pedir, autorizar, cancelar: () => cerrarCon(null) };
}
