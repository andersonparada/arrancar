import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue';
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

/** Sin estorbar: si falla solo queda una nota, y lo escrito sigue en la pantalla. */
function usarEscritura({ pantalla, dia, formas }: EstadoDelDia) {
  const sinGuardar = ref(false);
  const memoria: Memoria = { ultimo: '', apagado: false };
  let enCurso: Promise<unknown> = Promise.resolve();
  const firma = () => (pantalla.value ? JSON.stringify(contenidoDeBorrador(dia.value, formas.value)) : '');

  async function mandar(): Promise<void> {
    const actual = firma();
    if (memoria.apagado || !pantalla.value || actual === memoria.ultimo) return;
    try {
      await apiDiasDeCuadrilla.guardarBorrador(consultaDe(pantalla.value), JSON.parse(actual) as ContenidoDelDia);
      memoria.ultimo = actual;
      sinGuardar.value = false;
    } catch {
      sinGuardar.value = true;
    }
  }

  return {
    sinGuardar,
    firma,
    guardarAhora: () => (enCurso = enCurso.then(mandar)),
    /** Lo que hay en la pantalla se da por guardado: desde aquí solo cuentan los cambios. */
    partirDeAqui: (encendido: boolean) => Object.assign(memoria, { ultimo: firma(), apagado: !encendido }),
  };
}

/** Guardar solo: al pasar el tiempo, al cambiar de aplicación y al salir. */
function guardarSolo(escritura: ReturnType<typeof usarEscritura>): void {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  watch(escritura.firma, () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(escritura.guardarAhora, ESPERA);
  });
  const alOcultar = () => document.visibilityState === 'hidden' && void escritura.guardarAhora();
  onMounted(() => document.addEventListener('visibilitychange', alOcultar));
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', alOcultar);
    clearTimeout(temporizador);
    void escritura.guardarAhora();
  });
}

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
  guardarSolo(escritura);
  return {
    ...usarOferta(estado, escritura),
    sinGuardar: escritura.sinGuardar,
    guardarAhora: escritura.guardarAhora,
    /** Antes de guardar el día: que un borrador atrasado no vuelva a aparecer después. */
    apagar: async () => {
      await escritura.guardarAhora();
      escritura.partirDeAqui(false);
    },
    encender: () => void escritura.partirDeAqui(true),
  };
}
