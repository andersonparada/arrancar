import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { quitarErrorAlCambiar, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiChequesAnulados } from '../../servicios/cheques-anulados.api';
import type { ChequeAnulado } from '../../servicios/tipos-de-cheques-anulados';
import {
  erroresDeReconocer,
  nombreDelCheque,
  pedidoDeReconocer,
  reconocerVacio,
  resumenDeReconocer,
  type EdicionDeReconocer,
} from './edicion-de-decision';

/** Envía el reconocimiento; avisa del éxito y de lo que el servidor señala sin bloquear (p. ej. NIT vacío desde Q30,000). */
function usarEnvioDeReconocer(edicion: Ref<EdicionDeReconocer>, alTerminar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  quitarErrorAlCambiar(errores, 'proveedorId', () => edicion.value.proveedorId);
  quitarErrorAlCambiar(errores, 'naturaleza', () => edicion.value.naturaleza);

  async function confirmar(): Promise<void> {
    const invalidos = erroresDeReconocer(edicion.value);
    if (Object.keys(invalidos).length) {
      errores.value = invalidos;
      return;
    }
    const id = edicion.value.cheque?.movimientoId ?? '';
    const pedido = pedidoDeReconocer(edicion.value);
    let delServidor: string[] = [];
    const bien = await enviar(async () => {
      delServidor = (await apiChequesAnulados.reconocer(id, pedido)).avisos;
    });
    if (!bien) return;
    edicion.value.abierta = false;
    const avisos = usarAvisos();
    avisos.exito('Deuda reconocida: quedó una cuenta por pagar por el monto del cheque.');
    delServidor.forEach((aviso) => avisos.error(aviso));
    await alTerminar();
  }
  return { enviando, errores, confirmar };
}

/** La ventana de reconocer la deuda de un cheque anulado: proveedor, naturaleza y datos del documento. */
export function usarVentanaDeReconocer(
  alTerminar: () => Promise<void>,
  alAbrir: () => Promise<void>,
  nombreDelProveedor: (id: string | null) => string,
) {
  const edicion = ref<EdicionDeReconocer>(reconocerVacio());
  const envio = usarEnvioDeReconocer(edicion, alTerminar);

  async function abrir(cheque: ChequeAnulado): Promise<void> {
    edicion.value = { ...reconocerVacio(), abierta: true, cheque, numero: `${nombreDelCheque(cheque)} de apertura` };
    envio.errores.value = {};
    await alAbrir();
  }
  const cerrar = (): void => {
    edicion.value.abierta = false;
  };
  const resumen = computed(() => {
    const { cheque, proveedorId } = edicion.value;
    return cheque && proveedorId ? resumenDeReconocer(cheque, nombreDelProveedor(proveedorId)) : '';
  });
  return { edicion, ...envio, resumen, abrir, cerrar };
}
