import { computed, watch, type Ref } from 'vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { ReciboPendiente } from '../../servicios/tipos-de-depositos';
import { cuentasDelDeposito } from './cuentas-del-deposito';
import { totalMarcado, type EdicionDeDeposito } from './edicion-de-deposito';

export type PedirTope = (fecha?: string) => Promise<{ montoSinRecibo: string }>;

interface VentanaConEdicion {
  edicion: Ref<EdicionDeDeposito>;
  abierta: Ref<boolean>;
}

/** `rellenaAlCambiarFecha` es falso al corregir: la ventana conserva lo que el depósito llevaba sin recibo. */
export interface OpcionesDeTope {
  pedirTope: PedirTope;
  /** Donde queda el tope; lo crea quien abre la ventana porque también lo usa al enviar. */
  tope: Ref<number | null>;
  rellenaAlCambiarFecha?: boolean;
}

/** El tope llega como texto y puede ser negativo. */
const centavosDelTope = (texto: string): number | null => {
  const centavos = aCentavos(texto.replace(/^-/, ''));
  return centavos !== null && texto.startsWith('-') ? -centavos : centavos;
};

/** El tope de lo que se deposita sin recibo con la fecha escrita; al cambiarla se vuelve a pedir. */
function usarTope({ edicion, abierta }: VentanaConEdicion, opciones: OpcionesDeTope) {
  const { pedirTope, tope, rellenaAlCambiarFecha = true } = opciones;
  async function proponer(rellenar = true): Promise<void> {
    const texto = await pedirTope(edicion.value.fecha || undefined).then(
      ({ montoSinRecibo }) => montoSinRecibo,
      () => '',
    );
    tope.value = texto === '' ? null : centavosDelTope(texto);
    // Un tope negativo no se escribe en el campo: se explica aparte.
    if (rellenar) edicion.value.montoSinRecibo = tope.value !== null && tope.value > 0 ? texto : '';
  }
  watch(
    () => edicion.value.fecha,
    () => void (abierta.value && proponer(rellenaAlCambiarFecha)),
  );
  return { proponer };
}

/** Lo que suma la ventana: los recibos marcados y las cuentas de lo que se deposita. */
export function usarSumas(recibos: { value: ReciboPendiente[] }, ventana: VentanaConEdicion, opciones: OpcionesDeTope) {
  const { edicion } = ventana;
  const { tope } = opciones;
  const { proponer } = usarTope(ventana, opciones);
  const calculo = computed(() =>
    cuentasDelDeposito(edicion.value, {
      marcadoCentavos: totalMarcado(recibos.value, edicion.value.cobroIds),
      topeCentavos: tope.value,
    }),
  );
  return { tope, proponer, calculo };
}
