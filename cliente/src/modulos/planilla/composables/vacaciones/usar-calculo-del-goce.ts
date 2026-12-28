import { ref, watch, type Ref } from 'vue';
import { erroresPorCampo, sinAviso } from '@/modulos/core/composables/usar-formulario';
import { apiVacaciones, type GoceCalculado } from '../../servicios/vacaciones.api';
import {
  admiteLaPropuesta,
  diasPropuestos,
  sePuedeCalcular,
  solicitudDeGoce,
  type EdicionDeGoce,
} from './edicion-de-goce';

/** Espera a que se termine de escribir antes de pedir la cuenta. */
const PAUSA = 250;

const mensajeDe = (error: unknown): string =>
  error instanceof Error ? error.message : 'No se pudo calcular las vacaciones.';

/** Sin días escritos, pregunta por un día para saber lo pendiente y lo propone. */
async function proponerDias(edicion: Ref<EdicionDeGoce>, sinPropuesta: Ref<boolean>): Promise<void> {
  const pedido = { ...edicion.value, diasHabiles: '1' };
  if (!sePuedeCalcular(pedido)) return;
  const { saldo } = await apiVacaciones.calcular(solicitudDeGoce(pedido));
  const actual = edicion.value;
  if (!admiteLaPropuesta(actual, pedido)) return;
  const diasHabiles = diasPropuestos(saldo);
  sinPropuesta.value = !diasHabiles;
  edicion.value = { ...actual, diasHabiles };
}

/** Lo que cambia la cuenta: si no cambia, no se vuelve a pedir. */
const claveDe = (edicion: EdicionDeGoce): string =>
  [
    edicion.abierta,
    edicion.trabajadorId,
    edicion.primerDia,
    edicion.diasHabiles,
    edicion.pago,
    edicion.sabadoNoSeTrabaja,
  ].join('|');

/** La cuenta que respondió el servidor o lo que no aceptó: en su casilla si la señala; si no, como texto general. */
function usarResultadoDeLaCuenta() {
  const goce = ref<GoceCalculado | null>(null);
  const fallo = ref<string | null>(null);
  const erroresDeLaCuenta = ref<Record<string, string>>({});

  function repartir(error: unknown): void {
    const porCampo = erroresPorCampo(error);
    if (porCampo) erroresDeLaCuenta.value = sinAviso(porCampo);
    else fallo.value = mensajeDe(error);
  }

  function limpiar(): void {
    goce.value = fallo.value = null;
    erroresDeLaCuenta.value = {};
  }

  return { goce, fallo, erroresDeLaCuenta, repartir, limpiar };
}

/** Pide la cuenta con una pausa; una respuesta lenta no pisa a una más nueva. */
function usarPeticionDeLaCuenta(edicion: Ref<EdicionDeGoce>) {
  const resultado = usarResultadoDeLaCuenta();
  const calculando = ref(false);
  let turno = 0;
  let pausa: ReturnType<typeof setTimeout> | undefined;

  async function calcular(mio: number): Promise<void> {
    try {
      const nuevo = await apiVacaciones.calcular(solicitudDeGoce(edicion.value));
      if (mio === turno) resultado.goce.value = nuevo;
    } catch (error) {
      if (mio === turno) resultado.repartir(error);
    } finally {
      if (mio === turno) calculando.value = false;
    }
  }

  function programar(): void {
    const mio = ++turno;
    clearTimeout(pausa);
    resultado.limpiar();
    calculando.value = edicion.value.abierta && sePuedeCalcular(edicion.value);
    if (calculando.value) pausa = setTimeout(() => void calcular(mio), PAUSA);
  }

  return { calculando, programar, ...resultado };
}

/** Los días que se proponen al elegir la persona y la fecha; `sinPropuesta` si no se sabe o no hay pendientes. */
function usarPropuestaDeDias(edicion: Ref<EdicionDeGoce>, fallo: Ref<string | null>) {
  const sinPropuesta = ref(false);
  watch(
    () => `${edicion.value.trabajadorId}|${edicion.value.primerDia}`,
    () => {
      sinPropuesta.value = false;
      if (edicion.value.diasEscritos) return;
      proponerDias(edicion, sinPropuesta).catch((error: unknown) => (fallo.value = mensajeDe(error)));
    },
  );
  return sinPropuesta;
}

/** La cuenta del goce que se está escribiendo y la propuesta de sus días. */
export function usarCalculoDelGoce(edicion: Ref<EdicionDeGoce>) {
  const { programar, ...cuenta } = usarPeticionDeLaCuenta(edicion);
  watch(() => claveDe(edicion.value), programar);
  return { ...cuenta, sinPropuesta: usarPropuestaDeDias(edicion, cuenta.fallo) };
}
