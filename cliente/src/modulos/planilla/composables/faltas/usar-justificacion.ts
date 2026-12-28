import { computed, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiNovedades, type JustificacionHecha, type Novedad } from '../../servicios/novedades.api';
import { apiPlanillas, type Planilla } from '../../servicios/planillas.api';
import { usarClaveDeEnvio } from '../novedades/clave-de-envio';
import { planDeJustificacion, type MotivoQueJustifica } from './justificacion-de-falta';

/** La falta que se está justificando. */
export interface FaltaAbierta {
  falta: Novedad;
  nombre: string;
  planilla: Planilla | null;
}

const mensajeDe = (error: unknown) => (error instanceof Error ? error.message : 'No se pudo justificar la falta.');

/** Crear la complementaria de la planilla que tomó la falta y abrirla. */
function usarComplementaria(
  abierta: Ref<FaltaAbierta | null>,
  { hecho, error }: { hecho: Ref<JustificacionHecha | null>; error: Ref<string> },
) {
  const router = useRouter();
  const creando = ref(false);
  async function crearComplementaria(): Promise<void> {
    const planilla = hecho.value?.planilla;
    if (!planilla) return;
    creando.value = true;
    try {
      const nueva = await apiPlanillas.complementaria(planilla.complementaA ?? planilla.id, null);
      abierta.value = null;
      await router.push({ name: 'planilla.planillas.ficha', params: { planillaId: nueva.id } });
    } catch (fallo) {
      error.value = mensajeDe(fallo);
    } finally {
      creando.value = false;
    }
  }
  return { creando, crearComplementaria };
}

function usarPlan(abierta: Ref<FaltaAbierta | null>) {
  const { puede } = usarSesion();
  const puedeDevolver = puede('planilla.planillas.calcular') && puede('planilla.montos.ver');
  return {
    puedeComplementar: puede('planilla.planillas.crear'),
    plan: computed(() =>
      abierta.value
        ? planDeJustificacion(abierta.value.falta, { planilla: abierta.value.planilla, puedeDevolver })
        : null,
    ),
  };
}

/** Trae la planilla que tomó la falta, para decir qué va a pasar; sin ella, lo decide el servidor. */
function usarApertura(abierta: Ref<FaltaAbierta | null>, limpiar: () => void) {
  const puedeVer = usarSesion().puede('planilla.planillas.ver');
  return async function abrir(falta: Novedad, nombre: string): Promise<void> {
    const planilla =
      falta.planillaId && puedeVer ? await apiPlanillas.obtener(falta.planillaId).catch(() => null) : null;
    limpiar();
    abierta.value = { falta, nombre, planilla };
  };
}

/** Lo que se elige en la ventana y, al terminar, `hecho`: lo que hizo el servidor, para decir qué sigue. */
function usarEleccion() {
  const motivo = ref<MotivoQueJustifica>();
  const enviando = ref(false);
  const error = ref('');
  const hecho = ref<JustificacionHecha | null>(null);
  const limpiar = () => {
    motivo.value = undefined;
    error.value = '';
    hecho.value = null;
  };
  return { motivo, enviando, error, hecho, limpiar };
}

function usarEnvio(abierta: Ref<FaltaAbierta | null>, recargar: () => Promise<unknown>) {
  const avisos = usarAvisos();
  const eleccion = usarEleccion();
  const { motivo, enviando, error, hecho } = eleccion;
  const { plan, puedeComplementar } = usarPlan(abierta);
  // Un reintento tras perder la respuesta lleva la misma clave: el servidor devuelve lo que ya hizo.
  const envio = usarClaveDeEnvio();

  async function justificar(): Promise<void> {
    const actual = abierta.value;
    if (!actual || !motivo.value || enviando.value) return;
    enviando.value = true;
    error.value = '';
    const { id } = actual.falta;
    try {
      hecho.value = await apiNovedades.justificar(id, motivo.value, envio.para([id, motivo.value]));
      envio.olvidar();
      avisos.exito('Falta justificada.');
    } catch (fallo) {
      error.value = mensajeDe(fallo);
    } finally {
      enviando.value = false;
      await recargar();
    }
  }

  return { ...eleccion, plan, puedeComplementar, justificar };
}

/** La ventana de «Justificar»: se elige el motivo, se anota y dice qué sigue. */
export function usarJustificacion(recargar: () => Promise<unknown>) {
  const abierta = ref<FaltaAbierta | null>(null);
  const envio = usarEnvio(abierta, recargar);
  return {
    abierta,
    ...envio,
    abrir: usarApertura(abierta, envio.limpiar),
    ...usarComplementaria(abierta, envio),
    cerrar: () => void (abierta.value = null),
  };
}

export type Justificacion = ReturnType<typeof usarJustificacion>;
