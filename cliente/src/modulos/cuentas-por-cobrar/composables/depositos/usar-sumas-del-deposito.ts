import { computed, watch, type Ref } from 'vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { ReciboPendiente } from '../../servicios/tipos-de-depositos';
import { cuentasDelDeposito } from './cuentas-del-deposito';
import { contextoDelDeposito, type EdicionDeDeposito } from './edicion-de-deposito';

export type PedirTope = (fecha?: string) => Promise<{ montoSinRecibo: string }>;

interface VentanaConEdicion {
  edicion: Ref<EdicionDeDeposito>;
  abierta: Ref<boolean>;
}

export interface OpcionesDeTope {
  pedirTope: PedirTope;
  /** Donde queda el tope; lo crea quien abre la ventana porque también lo usa al enviar. */
  tope: Ref<number | null>;
}

/** El tope llega como texto y puede ser negativo. */
const centavosDelTope = (texto: string): number | null => {
  const centavos = aCentavos(texto.replace(/^-/, ''));
  return centavos !== null && texto.startsWith('-') ? -centavos : centavos;
};

/**
 * El tope de lo que se deposita sin recibo con la fecha escrita; al cambiarla se vuelve a pedir. Nunca se escribe en el
 * campo: lo que se depositó lo dice la boleta, y un monto propuesto hacía anotar dinero que no salió.
 */
function usarTope({ edicion, abierta }: VentanaConEdicion, { pedirTope, tope }: OpcionesDeTope) {
  async function leerTope(): Promise<void> {
    const texto = await pedirTope(edicion.value.fecha || undefined).then(
      ({ montoSinRecibo }) => montoSinRecibo,
      () => '',
    );
    tope.value = texto === '' ? null : centavosDelTope(texto);
  }
  watch(
    () => edicion.value.fecha,
    () => void (abierta.value && leerTope()),
  );
  return { leerTope };
}

/** Lo que suma la ventana: los recibos marcados y las cuentas de lo que se deposita. */
export function usarSumas(recibos: { value: ReciboPendiente[] }, ventana: VentanaConEdicion, opciones: OpcionesDeTope) {
  const { edicion } = ventana;
  const { tope } = opciones;
  const { leerTope } = usarTope(ventana, opciones);
  const calculo = computed(() =>
    cuentasDelDeposito(edicion.value, contextoDelDeposito(recibos.value, edicion.value.cobroIds, tope.value)),
  );
  return { tope, leerTope, calculo };
}
