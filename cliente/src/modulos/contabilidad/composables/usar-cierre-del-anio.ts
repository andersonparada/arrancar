import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiEjercicios, type CierreDelAnio, type RevisionDelAnio } from '../servicios/ejercicios.api';
import { apiPeriodos, type Periodo } from '../servicios/periodos.api';
import { motivoCompleto, motivoPropuesto } from './logica-de-cierre';
import { textoDeConfirmacionDelAnio } from './logica-del-anio';
import { usarReaperturaDelAnio } from './usar-reapertura-del-anio';

interface LoLeidoDelAnio {
  cierre: CierreDelAnio;
  periodos: Periodo[];
  reabrible: boolean;
  revision: RevisionDelAnio | null;
}

/** Cómo está el año y, si sigue abierto y se puede cerrar, su revisión. */
async function leerElAnio(anio: number, revisa: boolean): Promise<LoLeidoDelAnio> {
  const [estado, cierre] = await Promise.all([apiPeriodos.estado(), apiEjercicios.cierre(anio)]);
  return {
    cierre,
    periodos: estado.periodos,
    reabrible: estado.ejercicioReabrible === anio,
    revision: !cierre.cerrado && revisa ? await apiEjercicios.revisar(anio) : null,
  };
}

/** Trae el año al abrir la pantalla, al cambiar de año y al pedir que se revise de nuevo. */
function usarDatosDelAnio(ejercicio: Ref<number>) {
  const sesion = usarSesion();
  const datos = ref<LoLeidoDelAnio | null>(null);
  const cargando = ref(true);
  const fallo = ref('');
  /** El último pedido: la respuesta de uno anterior (otro año) que llegue tarde se descarta. */
  let pedido = 0;

  async function cargar(): Promise<void> {
    const mio = ++pedido;
    cargando.value = true;
    fallo.value = '';
    try {
      const leido = await leerElAnio(ejercicio.value, sesion.puede('contabilidad.ejercicios.cerrar'));
      if (mio === pedido) datos.value = leido;
    } catch (error) {
      if (mio === pedido) fallo.value = error instanceof Error ? error.message : 'No se pudo revisar el año.';
    } finally {
      if (mio === pedido) cargando.value = false;
    }
  }
  watch(ejercicio, cargar, { immediate: true });
  return { ...partesDe(datos), cargando, fallo, cargar };
}

/** Lo leído, repartido como lo pide la pantalla. */
const partesDe = (datos: Ref<LoLeidoDelAnio | null>) => ({
  cierre: computed(() => datos.value?.cierre ?? null),
  periodos: computed(() => datos.value?.periodos ?? []),
  reabrible: computed(() => datos.value?.reabrible ?? false),
  revision: computed(() => datos.value?.revision ?? null),
});

interface ContextoDeCierreDelAnio {
  motivo: Ref<string>;
  enviar: (accion: () => Promise<unknown>) => Promise<boolean>;
  recargar: () => Promise<void>;
}

/** Confirma con el resumen y manda la huella que se vio; si el servidor la rechaza, se vuelve a revisar. */
async function confirmarYCerrar(c: ContextoDeCierreDelAnio, revision: RevisionDelAnio): Promise<void> {
  const avisos = usarAvisos();
  const confirmado = await avisos.confirmar({
    titulo: `Cerrar el año ${revision.ejercicio}`,
    mensaje: textoDeConfirmacionDelAnio(revision),
    textoConfirmar: 'Cerrar el año',
  });
  if (!confirmado) return;
  const texto = revision.exigeMotivo ? c.motivo.value.trim() : '';
  const cuerpo = { huella: revision.huella, ...(texto ? { motivo: texto } : {}) };
  let codigo: string | undefined;
  const salio = await c.enviar(() =>
    apiEjercicios.cerrar(revision.ejercicio, cuerpo).catch((error: unknown) => {
      codigo = error instanceof ErrorApi ? error.codigo : undefined;
      throw error;
    }),
  );
  if (salio) {
    c.motivo.value = '';
    avisos.exito(`El año ${revision.ejercicio} quedó cerrado.`);
  }
  if (salio || codigo) await c.recargar();
}

/** El motivo y si ya se puede cerrar; lo que la revisión explica llega escrito, para aceptarlo o cambiarlo. */
function usarMotivoDelCierre(ejercicio: Ref<number>, revision: Ref<RevisionDelAnio | null>) {
  const motivo = ref('');
  watch(ejercicio, () => (motivo.value = ''));
  watch(revision, (actual) => {
    if (actual && !motivo.value) motivo.value = motivoPropuesto(actual.hallazgos);
  });
  const puedeCerrar = computed(() => {
    const actual = revision.value;
    return !!actual?.puedeCerrar && motivoCompleto(actual.exigeMotivo, motivo.value);
  });
  return { motivo, puedeCerrar };
}

/** La pantalla del cierre de un año: revisar, cerrar y reabrir. */
export function usarCierreDelAnio(ejercicio: Ref<number>) {
  const datos = usarDatosDelAnio(ejercicio);
  const { enviando, errores, enviar } = usarFormulario();
  const { motivo, puedeCerrar } = usarMotivoDelCierre(ejercicio, datos.revision);
  const cerrar = async (): Promise<void> => {
    if (datos.revision.value && puedeCerrar.value) {
      await confirmarYCerrar({ motivo, enviar, recargar: datos.cargar }, datos.revision.value);
    }
  };
  const reapertura = usarReaperturaDelAnio(ejercicio, () => {
    motivo.value = '';
    return datos.cargar();
  });

  const puedeReabrir = computed(() => usarSesion().puede('contabilidad.ejercicios.reabrir'));

  return { ...datos, motivo, enviando, errores, puedeCerrar, puedeReabrir, cerrar, reapertura };
}
