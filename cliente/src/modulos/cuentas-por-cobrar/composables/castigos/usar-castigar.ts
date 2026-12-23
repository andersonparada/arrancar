import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCastigos } from '../../servicios/castigos.api';
import type { Castigo, PropuestaDeCastigo } from '../../servicios/tipos-de-castigos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import {
  castigoNuevo,
  erroresDelCastigo,
  montoParaProponer,
  solicitudDeCastigo,
  type EdicionDeCastigo,
} from './edicion-de-castigo';

/** El castigo ya quedó anotado aunque el archivo falle: se avisa dónde subirlo y no se repite el castigo. */
async function adjuntarSiHay(castigo: Castigo, archivo: File | null): Promise<void> {
  if (!archivo) return;
  try {
    await apiCastigos.adjuntar(castigo.id, archivo);
  } catch (error) {
    const causa = error instanceof Error ? error.message : '';
    usarAvisos().error(
      `El castigo ${castigo.numero} se anotó, pero el archivo no se subió. Súbalo desde la ficha del castigo. ${causa}`,
    );
  }
}

/** La fecha mínima y su motivo dependen del monto: al cambiarlo se pide otra vez. Manda la última respuesta. */
function seguirElMonto(edicion: Ref<EdicionDeCastigo>, propuesta: Ref<PropuestaDeCastigo | null>): void {
  let pedido = 0;
  watch(
    () => edicion.value.monto,
    async (escrito) => {
      const actual = propuesta.value;
      const monto = actual && montoParaProponer(escrito, actual.saldo);
      if (!actual || !monto) return;
      const este = ++pedido;
      try {
        const nueva = await apiCastigos.proponer(actual.cargoId, monto);
        if (este === pedido && propuesta.value?.cargoId === nueva.cargoId) propuesta.value = nueva;
      } catch {
        // Se queda la anterior: el servidor vuelve a comprobar la fecha al castigar.
      }
    },
  );
}

/** La ventana «Castigar»: pregunta al servidor cuánto se debe y qué advertir antes de abrirla. */
export function usarCastigar(alTerminar: () => Promise<unknown>) {
  const avisos = usarAvisos();
  const propuesta = ref<PropuestaDeCastigo | null>(null);
  const ventana = usarVentanaDeAccion<EdicionDeCastigo, Castigo>({
    inicial: () => castigoNuevo(propuesta.value?.saldo ?? ''),
    validar: (edicion) => erroresDelCastigo(edicion, propuesta.value!),
    enviar: async (edicion) => {
      const castigo = await apiCastigos.registrar(solicitudDeCastigo(propuesta.value!.cargoId, edicion));
      await adjuntarSiHay(castigo, edicion.archivo);
      return castigo;
    },
    exito: ({ numero }) => `Castigo ${numero} anotado.`,
    alTerminar,
  });
  seguirElMonto(ventana.edicion, propuesta);
  async function abrir(cargoId: string): Promise<void> {
    try {
      propuesta.value = await apiCastigos.proponer(cargoId);
      ventana.abrir();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo preparar el castigo.');
    }
  }
  return { ...ventana, propuesta, abrirPara: abrir };
}

export type Castigar = ReturnType<typeof usarCastigar>;
