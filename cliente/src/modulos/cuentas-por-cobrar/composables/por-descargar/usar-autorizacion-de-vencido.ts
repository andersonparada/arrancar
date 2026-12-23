import { ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { SalidaConVencidos } from '../../servicios/lotes-vencidos.api';
import type { LineaPorDescargar } from '../../servicios/por-descargar.api';
import { autorizarVencido, type CredencialesDeVencido, type VencidoAutorizado } from '../autorizacion-de-vencido';

interface Pedida {
  cajaId: string;
  salida: SalidaConVencidos;
}

async function concedidaPara({ cajaId, salida }: Pedida, credenciales: CredencialesDeVencido) {
  const { concedida: _concedida, ...vencido } = await autorizarVencido(cajaId, salida, credenciales);
  return vencido;
}

/**
 * Pide a otra persona que autorice sacar el lote vencido de una línea. `pedir` abre la ventana y devuelve la
 * autorización (de un solo uso, ligada a esa línea y a esos lotes), o `null` si se cerró.
 */
export function usarAutorizacionDeVencido() {
  const pedida = ref<Pedida | null>(null);
  const { enviando, errores, enviar } = usarFormulario();
  let terminar: ((autorizado: VencidoAutorizado | null) => void) | null = null;

  function cerrarCon(autorizado: VencidoAutorizado | null): void {
    pedida.value = null;
    terminar?.(autorizado);
    terminar = null;
  }

  function pedir(
    { cajaId, lineaId }: LineaPorDescargar,
    lotes: { loteId: string; cantidad: string }[],
  ): Promise<VencidoAutorizado | null> {
    pedida.value = { cajaId, salida: { tipo: 'descarga', lineaId, lotes } };
    errores.value = {};
    return new Promise((resolver) => (terminar = resolver));
  }

  async function autorizar(credenciales: CredencialesDeVencido): Promise<void> {
    const actual = pedida.value;
    if (actual) await enviar(async () => cerrarCon(await concedidaPara(actual, credenciales)));
  }

  return { pedida, enviando, errores, pedir, autorizar, cancelar: () => cerrarCon(null) };
}
