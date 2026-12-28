import { computed, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';
import { apiPlanillas, type Planilla } from '../../servicios/planillas.api';
import {
  datosDeLaJustificacion,
  planDeJustificacion,
  type MotivoQueJustifica,
  type PlanDeJustificacion,
} from './justificacion-de-falta';

/** La falta que se está justificando. */
export interface FaltaAbierta {
  falta: Novedad;
  nombre: string;
  planilla: Planilla | null;
}

const mensajeDe = (error: unknown) => (error instanceof Error ? error.message : 'No se pudo justificar la falta.');

/** Primero se anota el permiso y después se anula la falta: si algo falla a medias, no se pierde lo anotado. */
async function registrarJustificacion(
  { falta, planilla }: FaltaAbierta,
  motivo: MotivoQueJustifica,
  plan: PlanDeJustificacion,
): Promise<void> {
  if (plan.caso === 'calculada' && planilla) await apiPlanillas.volverABorrador(planilla.id);
  await apiNovedades.registrarDeCampo([datosDeLaJustificacion(falta, motivo)]);
  if (!plan.anular) return;
  await apiNovedades.anular(falta.id).catch((error: unknown) => {
    throw new Error(`El permiso quedó anotado, pero la falta sigue: anúlela en Novedades. ${mensajeDe(error)}`);
  });
}

/** Crear la complementaria de la planilla que tomó la falta y abrirla. */
function usarComplementaria(abierta: Ref<FaltaAbierta | null>, error: Ref<string>) {
  const router = useRouter();
  const creando = ref(false);
  async function crearComplementaria(): Promise<void> {
    const planilla = abierta.value?.planilla;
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

/** Trae la planilla que tomó la falta, para decir qué va a pasar; sin ella se sigue igual. */
function usarApertura(abierta: Ref<FaltaAbierta | null>, limpiar: () => void) {
  const puedeVer = usarSesion().puede('planilla.planillas.ver');
  return async function abrir(falta: Novedad, nombre: string): Promise<void> {
    const planilla =
      falta.planillaId && puedeVer ? await apiPlanillas.obtener(falta.planillaId).catch(() => null) : null;
    limpiar();
    abierta.value = { falta, nombre, planilla };
  };
}

/** Lo que se elige en la ventana y, al terminar, `hecho`: el plan con que se hizo, para decir qué sigue. */
function usarEleccion() {
  const motivo = ref<MotivoQueJustifica>();
  const enviando = ref(false);
  const error = ref('');
  const hecho = ref<PlanDeJustificacion | null>(null);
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

  async function justificar(): Promise<void> {
    const [actual, elPlan] = [abierta.value, plan.value];
    if (!actual || !elPlan || !motivo.value) return;
    enviando.value = true;
    error.value = '';
    try {
      await registrarJustificacion(actual, motivo.value, elPlan);
      hecho.value = elPlan;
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
    ...usarComplementaria(abierta, envio.error),
    cerrar: () => void (abierta.value = null),
  };
}

export type Justificacion = ReturnType<typeof usarJustificacion>;
