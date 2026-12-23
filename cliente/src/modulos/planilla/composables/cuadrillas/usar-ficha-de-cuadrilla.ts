import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCuadrillas, type Cuadrilla } from '../../servicios/cuadrillas.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';

export interface EdicionDeVigencia {
  accion: 'cerrar' | 'reabrir' | null;
  fecha: string;
}

async function eliminarCuadrilla(cuadrilla: Cuadrilla): Promise<boolean> {
  const avisos = usarAvisos();
  const confirmado = await avisos.confirmar({
    titulo: 'Eliminar cuadrilla',
    mensaje: `¿Eliminar la cuadrilla «${cuadrilla.nombre}»? No se puede deshacer. Si ya tiene jornadas, aunque estén anuladas, el sistema no lo permite: en ese caso ciérrela.`,
    textoConfirmar: 'Eliminar',
    peligroso: true,
  });
  if (!confirmado) return false;
  try {
    await apiCuadrillas.eliminar(cuadrilla.id);
    avisos.exito('Cuadrilla eliminada.');
    return true;
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo eliminar.');
    return false;
  }
}

const PENDIENTES_AL_CERRAR = 'Quedaron jornadas sin repartir: esas personas todavía no tienen pago.';

/** Cierra o reabre. @returns Si quedaron jornadas sin repartir al cerrar. */
async function cambiarVigencia(id: string, { accion, fecha }: EdicionDeVigencia): Promise<boolean> {
  const resultado =
    accion === 'cerrar' ? await apiCuadrillas.cerrar(id, fecha) : await apiCuadrillas.reabrir(id, fecha || null);
  return resultado.avisos.includes('jornadas_sin_repartir_al_cerrar');
}

/** Cerrar (con la última fecha en que admite jornadas) y reabrir (con otra fecha o sin ella). */
function usarVigencia(cuadrilla: Ref<Cuadrilla | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeVigencia>({ accion: null, fecha: '' });

  async function guardar(): Promise<void> {
    const id = cuadrilla.value?.id;
    const { accion } = edicion.value;
    if (!id || !accion) return;
    let conPendientes = false;
    if (!(await enviar(async () => (conPendientes = await cambiarVigencia(id, edicion.value))))) return;
    edicion.value.accion = null;
    avisos.exito(accion === 'cerrar' ? 'Cuadrilla cerrada.' : 'Cuadrilla reabierta.');
    if (conPendientes) avisos.info(PENDIENTES_AL_CERRAR);
    await recargar();
  }

  return {
    edicion,
    errores,
    enviando,
    guardar,
    abrirCierre: () => (edicion.value = { accion: 'cerrar', fecha: fechaDeHoy() }),
    abrirReapertura: () => (edicion.value = { accion: 'reabrir', fecha: '' }),
    cancelar: () => (edicion.value.accion = null),
  };
}

/** La ficha de una cuadrilla con sus acciones de estado. */
export function usarFichaDeCuadrilla(cuadrillaId: string) {
  const {
    datos: cuadrilla,
    cargando,
    cargar,
  } = usarCarga<Cuadrilla | null>(() => apiCuadrillas.obtener(cuadrillaId), null, 'No se pudo cargar la cuadrilla.');
  return {
    cuadrilla,
    cargando,
    verMontos: usarSesion().puede('planilla.montos.ver'),
    veJornadas: usarSesion().puede('planilla.jornadas-de-cuadrilla.ver'),
    vigencia: usarVigencia(cuadrilla, cargar),
    /** @returns Si se eliminó (la página vuelve a la lista). */
    eliminar: async () => (cuadrilla.value ? eliminarCuadrilla(cuadrilla.value) : false),
  };
}
