import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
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
 * Pasar la plantación a producción, deshacerlo o retirarla, desde su ficha. Al salir bien recarga la ficha y deja a la
 * vista los avisos del servidor (por ejemplo, los meses de formación distintos de lo esperado).
 */
export function usarAccionesDePlantacion(plantacion: Readonly<Ref<Plantacion | null>>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAccionDePlantacion>({ abierta: false, accion: 'iniciar', fecha: '', texto: '' });
  const avisosDelPaso = ref<AvisoDePlantacion[] | null>(null);

  function abrir(accion: AccionDePlantacion): void {
    errores.value = {};
    avisosDelPaso.value = null;
    edicion.value = { abierta: true, accion, fecha: hoyEnIso(), texto: '' };
  }

  async function guardar(): Promise<void> {
    if (!plantacion.value) return;
    const falta = faltaParaLaAccion(edicion.value);
    if (falta) return void (errores.value = { general: falta });
    const { id, codigo } = plantacion.value;
    if (!(await enviar(async () => (avisosDelPaso.value = await mandar(id, edicion.value))))) return;
    avisos.exito(`${TEXTOS_DE_ACCION[edicion.value.accion].boton}: «${codigo}» listo.`);
    await recargar();
  }

  return { edicion, avisosDelPaso, enviando, errores, abrir, guardar, cerrar: () => (edicion.value.abierta = false) };
}
