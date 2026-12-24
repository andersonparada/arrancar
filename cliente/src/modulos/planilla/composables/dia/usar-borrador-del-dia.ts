import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue';
import { motivoDeSalida } from '@/modulos/core/acceso/motivo-de-salida';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiDiasDeCuadrilla, LIMITE_DE_APOYO_MS } from '../../servicios/dias-de-cuadrilla.api';
import type {
  ConsultaDelDia,
  ContenidoDelDia,
  DiaGuardado,
  PantallaDelDia,
} from '../../servicios/dias-de-cuadrilla.tipos';
import { contenidoDeBorrador, diaDelBorrador } from './borrador-del-dia';
import { seEscribe } from './dia-guardado';
import { recordarElDia } from './dia-por-seguir';
import type { DiaEnEdicion } from './edicion-del-dia';
import { avisoDeSesionVencida } from './fallos-del-envio';
import type { Formas } from './reglas-del-dia';

/** Se manda al cerrar una labor, al salir y a los 15 segundos del último cambio (§11.3). */
const ESPERA = 15_000;

export interface EstadoDelDia {
  pantalla: Ref<PantallaDelDia | null>;
  dia: Ref<DiaEnEdicion>;
  formas: ComputedRef<Formas>;
  /** El día que se está corrigiendo. */
  guardado?: Ref<DiaGuardado | null>;
}

const consultaDe = ({ cuadrilla, localidadId, fecha }: PantallaDelDia): ConsultaDelDia => ({
  cuadrillaId: cuadrilla.id,
  localidadId,
  fecha,
});

interface Memoria {
  ultimo: string;
  apagado: boolean;
  /** Cuándo aceptó el servidor el último borrador. */
  guardadoEn: string | null;
  sinSesion: boolean;
}

const versionDe = (guardado: EstadoDelDia['guardado']): number | null => guardado?.value?.version ?? null;

/** La pantalla de entrada lo dice, con la hora del último borrador, y al entrar se vuelve a este día. */
function salirSinSesion({ cuadrilla, fecha }: PantallaDelDia, guardadoEn: string | null): void {
  recordarElDia({ cuadrillaId: cuadrilla.id, fecha });
  motivoDeSalida.anotar(avisoDeSesionVencida(guardadoEn));
}

/** `ultimo` es siempre lo último que el servidor tiene (o la propuesta sin tocar). */
function usarMandado({ pantalla, dia, formas, guardado }: EstadoDelDia) {
  const sinGuardar = ref(false);
  const memoria: Memoria = { ultimo: '', apagado: false, guardadoEn: null, sinSesion: false };
  const firma = () => (pantalla.value ? JSON.stringify(contenidoDeBorrador(dia.value, formas.value)) : '');

  /** @returns si no queda nada escrito sin llegar al servidor. */
  async function mandar(): Promise<boolean> {
    const actual = firma();
    if (!pantalla.value || actual === memoria.ultimo) return true;
    if (memoria.apagado) return false;
    const abierta = pantalla.value;
    try {
      const contenido = JSON.parse(actual) as ContenidoDelDia;
      const consulta = consultaDe(abierta);
      const { guardadoEn } = await apiDiasDeCuadrilla.guardarBorrador(consulta, contenido, versionDe(guardado));
      Object.assign(memoria, { ultimo: actual, guardadoEn, sinSesion: false });
      sinGuardar.value = false;
      return true;
    } catch (error) {
      memoria.sinSesion = error instanceof ErrorApi && error.estado === 401;
      // La pantalla pudo quedar vacía al perderse la sesión: se usa lo que se tenía al mandar.
      if (memoria.sinSesion) salirSinSesion(abierta, memoria.guardadoEn);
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
    memoria,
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

/** Qué borrador vale para lo que se ve: el que se dejó sobre esta misma versión del día, si se puede escribir. */
function usarVigencia(estado: EstadoDelDia) {
  const puedeEditar = usarSesion().puede('planilla.dias-de-cuadrilla.editar');
  const escribible = (pantalla: PantallaDelDia) => seEscribe(pantalla, estado.guardado?.value ?? null, puedeEditar);
  const vigente = (pantalla: PantallaDelDia | null) => {
    if (!pantalla?.borrador || !escribible(pantalla)) return null;
    return (pantalla.borrador.versionBase ?? null) === versionDe(estado.guardado) ? pantalla.borrador : null;
  };
  return { escribible, vigente };
}

/** «Seguir» o «Empezar de nuevo», antes de escribir sobre lo que quedó. */
function usarOferta(estado: EstadoDelDia, escritura: ReturnType<typeof usarEscritura>) {
  const resuelto = ref(false);
  const { escribible, vigente } = usarVigencia(estado);
  const ofrecido = computed(() => (resuelto.value ? null : vigente(estado.pantalla.value)));
  watch(estado.pantalla, (pantalla) => {
    resuelto.value = false;
    const anterior = vigente(pantalla);
    escritura.memoria.guardadoEn = anterior?.guardadoEn ?? null;
    // Mientras se ofrece el anterior no se escribe encima de él.
    escritura.partirDeAqui(Boolean(pantalla && escribible(pantalla)) && !anterior);
  });
  const resolver = () => ((resuelto.value = true), escritura.partirDeAqui(true));

  return {
    ofrecido,
    seguir(): void {
      const contenido = ofrecido.value!.contenido as ContenidoDelDia;
      estado.dia.value = diaDelBorrador(estado.pantalla.value!, contenido, estado.guardado?.value);
      resolver();
    },
    async empezarDeNuevo(): Promise<void> {
      await apiDiasDeCuadrilla.descartarBorrador(consultaDe(estado.pantalla.value!)).catch(() => undefined);
      resolver();
    },
  };
}

/** Antes de cambiar de día o salir: guarda y, si no se puede, pregunta. Falso: quedarse. */
async function dejarElDia(escritura: ReturnType<typeof usarEscritura>): Promise<boolean> {
  if (await escritura.guardarAhora()) return true;
  // Sin sesión ya no hay nada que preguntar: la aplicación va a la pantalla de entrada, que lo explica.
  return escritura.memoria.sinSesion || confirmarPerderlo();
}

export function usarBorradorDelDia(estado: EstadoDelDia) {
  const escritura = usarEscritura(estado);
  const programar = guardarSolo(escritura);
  return {
    ...usarOferta(estado, escritura),
    sinGuardar: escritura.sinGuardar,
    guardarAhora: escritura.guardarAhora,
    guardadoEn: () => escritura.memoria.guardadoEn,
    dejar: () => dejarElDia(escritura),
    /** Antes de guardar el día: que un borrador atrasado no vuelva a aparecer después. */
    apagar: async () => {
      // Con mala señal puede haber varios en fila: el día no espera a todos.
      await Promise.race([escritura.guardarAhora(), new Promise((listo) => setTimeout(listo, LIMITE_DE_APOYO_MS))]);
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
