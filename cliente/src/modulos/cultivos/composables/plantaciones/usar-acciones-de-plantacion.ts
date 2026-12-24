import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiLabores } from '../../servicios/labores.api';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPlantaciones, type AvisoDePlantacion, type Plantacion } from '../../servicios/plantaciones.api';
import { hoyEnIso } from '../siembra/fechas';
import {
  faltaParaLaAccion,
  TEXTOS_DE_ACCION,
  type AccionDePlantacion,
  type EdicionDeAccionDePlantacion,
} from './acciones-de-plantacion';

/** Manda la acción al servidor y devuelve los avisos que respondió (el retiro no trae). */
async function mandar(id: string, edicion: EdicionDeAccionDePlantacion): Promise<AvisoDePlantacion[]> {
  const texto = edicion.texto.trim();
  if (edicion.accion === 'iniciar') return (await apiPlantaciones.iniciarProduccion(id, edicion.fecha)).avisos;
  if (edicion.accion === 'anular_inicio') return (await apiPlantaciones.anularInicio(id, texto)).avisos;
  await apiPlantaciones.retirar(id, { causa: texto, fecha: edicion.fecha });
  return [];
}

/**
 * Lo que el paso a producción va a rechazar: labores de «El día de la cuadrilla» sin pagar en la formación. Las cuenta el
 * servidor junto con los costos, así que solo se pregunta a quien puede verlos.
 */
function usarLaboresPendientes(plantacion: Readonly<Ref<Plantacion | null>>) {
  const veCostos = usarSesion().puede('cultivos.costos.ver');
  const pendientes = ref(0);
  async function revisar(accion: AccionDePlantacion): Promise<void> {
    pendientes.value = 0;
    const cicloId = plantacion.value?.cicloDeFormacionId;
    if (accion !== 'iniciar' || !veCostos || !cicloId) return;
    // Sin respuesta no se avisa: el servidor lo revisa de todos modos al confirmar.
    const costos = await apiLabores.costosDelCiclo(cicloId).catch(() => null);
    pendientes.value = costos?.manoDeObraEstimada?.laboresPendientes ?? 0;
  }
  return { pendientes, revisar };
}

interface AccionEnCurso {
  plantacion: Readonly<Ref<Plantacion | null>>;
  edicion: Ref<EdicionDeAccionDePlantacion>;
  avisosDelPaso: Ref<AvisoDePlantacion[] | null>;
  formulario: ReturnType<typeof usarFormulario>;
  recargar: () => Promise<void>;
}

/** Revisa lo que falta, manda la acción y, si salió bien, lo dice y recarga la ficha. */
function usarGuardadoDeAccion({ plantacion, edicion, avisosDelPaso, formulario, recargar }: AccionEnCurso) {
  const avisos = usarAvisos();
  return async function guardar(): Promise<void> {
    if (!plantacion.value) return;
    const falta = faltaParaLaAccion(edicion.value);
    if (falta) return void (formulario.errores.value = { general: falta });
    const { id, codigo } = plantacion.value;
    const mandada = async () => (avisosDelPaso.value = await mandar(id, edicion.value));
    if (!(await formulario.enviar(mandada))) return;
    avisos.exito(`${TEXTOS_DE_ACCION[edicion.value.accion].boton}: «${codigo}» listo.`);
    await recargar();
  };
}

/**
 * Pasar la plantación a producción, deshacerlo o retirarla, desde su ficha. Al salir bien recarga la ficha y deja a la
 * vista los avisos del servidor (por ejemplo, los meses de formación distintos de lo esperado).
 */
export function usarAccionesDePlantacion(plantacion: Readonly<Ref<Plantacion | null>>, recargar: () => Promise<void>) {
  const formulario = usarFormulario();
  const { enviando, errores } = formulario;
  const edicion = ref<EdicionDeAccionDePlantacion>({ abierta: false, accion: 'iniciar', fecha: '', texto: '' });
  const avisosDelPaso = ref<AvisoDePlantacion[] | null>(null);
  const labores = usarLaboresPendientes(plantacion);

  function abrir(accion: AccionDePlantacion): void {
    errores.value = {};
    avisosDelPaso.value = null;
    edicion.value = { abierta: true, accion, fecha: hoyEnIso(), texto: '' };
    void labores.revisar(accion);
  }

  const guardar = usarGuardadoDeAccion({ plantacion, edicion, avisosDelPaso, formulario, recargar });

  return {
    laboresPendientes: labores.pendientes,
    edicion,
    avisosDelPaso,
    enviando,
    errores,
    abrir,
    guardar,
    cerrar: () => (edicion.value.abierta = false),
  };
}
