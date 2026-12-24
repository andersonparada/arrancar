import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { ConsultaDelDia, ContenidoDelDia, PantallaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import { contenidoDeBorrador, diaDelBorrador } from './borrador-del-dia';
import type { DiaEnEdicion } from './edicion-del-dia';
import type { Formas } from './reglas-del-dia';

/** Se manda al cerrar una labor, al salir y a los 15 segundos del último cambio (§11.3). */
const ESPERA = 15_000;

export interface EstadoDelDia {
  pantalla: Ref<PantallaDelDia | null>;
  dia: Ref<DiaEnEdicion>;
  formas: ComputedRef<Formas>;
}

const consultaDe = ({ cuadrilla, localidadId, fecha }: PantallaDelDia): ConsultaDelDia => ({
  cuadrillaId: cuadrilla.id,
  localidadId,
  fecha,
});

interface Memoria {
  ultimo: string;
  apagado: boolean;
}

/** `ultimo` es siempre lo último que el servidor tiene (o la propuesta sin tocar). */
function usarMandado({ pantalla, dia, formas }: EstadoDelDia) {
  const sinGuardar = ref(false);
  const memoria: Memoria = { ultimo: '', apagado: false };
  const firma = () => (pantalla.value ? JSON.stringify(contenidoDeBorrador(dia.value, formas.value)) : '');

  /** @returns si no queda nada escrito sin llegar al servidor. */
  async function mandar(): Promise<boolean> {
    const actual = firma();
    if (!pantalla.value || actual === memoria.ultimo) return true;
    if (memoria.apagado) return false;
    try {
      await apiDiasDeCuadrilla.guardarBorrador(consultaDe(pantalla.value), JSON.parse(actual) as ContenidoDelDia);
      memoria.ultimo = actual;
      sinGuardar.value = false;
      return true;
    } catch {
      sinGuardar.value = true;
      return false;
    }
  }

  return { sinGuardar, memoria, firma, mandar };
}

/** Sin estorbar: si falla solo queda una nota, y lo escrito sigue en la pantalla. */
function usarEscritura(estado: EstadoDelDia) {
  const { sinGuardar, memoria, firma, mandar } = usarMandado(estado);
  let enCurso: Promise<unknown> = Promise.resolve();

  return {
    sinGuardar,
    firma,
    /** Uno detrás de otro, para que un envío atrasado no pise al siguiente. */
    guardarAhora(): Promise<boolean> {
      const envio = enCurso.then(mandar);
      enCurso = envio;
      return envio;
    },
    /** Lo que hay en la pantalla se da por guardado: desde aquí solo cuentan los cambios. */
    partirDeAqui(encendido: boolean): void {
      sinGuardar.value = false;
      Object.assign(memoria, { ultimo: firma(), apagado: !encendido });
    },
    /** Deja de escribir (o vuelve a hacerlo) sin olvidar lo que el servidor tiene. */
    apagar: (apagado: boolean) => void (memoria.apagado = apagado),
  };
}

/** Guardar solo: al pasar el tiempo, al cambiar de aplicación y al salir. */
function guardarSolo(escritura: ReturnType<typeof usarEscritura>): () => void {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const programar = () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(escritura.guardarAhora, ESPERA);
  };
  watch(escritura.firma, programar);
  const alOcultar = () => document.visibilityState === 'hidden' && void escritura.guardarAhora();
  onMounted(() => document.addEventListener('visibilitychange', alOcultar));
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', alOcultar);
    clearTimeout(temporizador);
    void escritura.guardarAhora();
  });
  return programar;
}

const confirmarPerderlo = () =>
  usarAvisos().confirmar({
    titulo: 'No se pudo guardar lo escrito',
    mensaje:
      'Si sigue, se pierde lo que anotó y no ha llegado al servidor. Cancele, revise la señal y vuelva a intentarlo.',
    textoConfirmar: 'Seguir y perderlo',
    peligroso: true,
  });

/** «Seguir» o «Empezar de nuevo», antes de escribir sobre lo que quedó. */
function usarOferta(estado: EstadoDelDia, escritura: ReturnType<typeof usarEscritura>) {
  const resuelto = ref(false);
  const ofrecido = computed(() => (resuelto.value ? null : (estado.pantalla.value?.borrador ?? null)));
  watch(estado.pantalla, (pantalla) => {
    resuelto.value = false;
    // Mientras se ofrece el anterior no se escribe encima de él.
    escritura.partirDeAqui(Boolean(pantalla && !pantalla.borrador));
  });
  const resolver = () => {
    resuelto.value = true;
    escritura.partirDeAqui(true);
  };

  return {
    ofrecido,
    seguir(): void {
      estado.dia.value = diaDelBorrador(estado.pantalla.value!, ofrecido.value!.contenido as ContenidoDelDia);
      resolver();
    },
    async empezarDeNuevo(): Promise<void> {
      await apiDiasDeCuadrilla.descartarBorrador(consultaDe(estado.pantalla.value!)).catch(() => undefined);
      resolver();
    },
  };
}

export function usarBorradorDelDia(estado: EstadoDelDia) {
  const escritura = usarEscritura(estado);
  const programar = guardarSolo(escritura);
  return {
    ...usarOferta(estado, escritura),
    sinGuardar: escritura.sinGuardar,
    guardarAhora: escritura.guardarAhora,
    /** Antes de cambiar de día o salir: guarda y, si no se puede, pregunta. Falso: quedarse. */
    dejar: async (): Promise<boolean> => (await escritura.guardarAhora()) || confirmarPerderlo(),
    /** Antes de guardar el día: que un borrador atrasado no vuelva a aparecer después. */
    apagar: async () => {
      await escritura.guardarAhora();
      escritura.apagar(true);
    },
    darPorGuardado: () => escritura.partirDeAqui(false),
    /** El día no se guardó: el borrador vuelve a intentarlo. */
    encender(): void {
      escritura.apagar(false);
      programar();
    },
  };
}
