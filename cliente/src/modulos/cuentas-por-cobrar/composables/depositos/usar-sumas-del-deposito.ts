import { computed, ref, watch, type Ref } from 'vue';
import type { ReciboPendiente } from '../../servicios/tipos-de-depositos';
import {
  diferenciaDelDeposito,
  sinReciboEnCentavos,
  sobreElTope,
  totalDelDeposito,
  totalMarcado,
  type EdicionDeDeposito,
} from './edicion-de-deposito';

export type PedirTope = (fecha?: string) => Promise<{ montoSinRecibo: string }>;

interface VentanaConEdicion {
  edicion: Ref<EdicionDeDeposito>;
  abierta: Ref<boolean>;
}

/** `rellenaAlCambiarFecha` es falso al corregir: la ventana conserva lo que el depósito llevaba sin recibo. */
export interface OpcionesDeTope {
  pedirTope: PedirTope;
  rellenaAlCambiarFecha?: boolean;
}

/** El tope de lo que se deposita sin recibo con la fecha escrita; al cambiarla se vuelve a pedir. */
function usarTope({ edicion, abierta }: VentanaConEdicion, opciones: OpcionesDeTope) {
  const { pedirTope, rellenaAlCambiarFecha = true } = opciones;
  const tope = ref<number | null>(null);
  async function proponer(rellenar = true): Promise<void> {
    const texto = await pedirTope(edicion.value.fecha || undefined).then(
      ({ montoSinRecibo }) => montoSinRecibo,
      () => '',
    );
    const centavos = sinReciboEnCentavos({ ...edicion.value, montoSinRecibo: texto });
    tope.value = texto === '' ? null : centavos;
    if (rellenar) edicion.value.montoSinRecibo = tope.value ? texto : '';
  }
  watch(
    () => edicion.value.fecha,
    () => void (abierta.value && proponer(rellenaAlCambiarFecha)),
  );
  return { tope, proponer };
}

/** Lo que suma la ventana: los recibos marcados, el total, el tope y la diferencia. */
export function usarSumas(recibos: { value: ReciboPendiente[] }, ventana: VentanaConEdicion, opciones: OpcionesDeTope) {
  const { edicion } = ventana;
  const marcado = computed(() => totalMarcado(recibos.value, edicion.value.cobroIds));
  const total = computed(() => totalDelDeposito(edicion.value, marcado.value));
  const { tope, proponer } = usarTope(ventana, opciones);
  return {
    marcado,
    total,
    tope,
    proponer,
    sobreElTope: computed(() => sobreElTope(edicion.value, tope.value)),
    diferencia: computed(() => diferenciaDelDeposito(edicion.value, total.value)),
  };
}
