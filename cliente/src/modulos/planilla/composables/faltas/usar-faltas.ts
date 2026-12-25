import { reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { FaltaPorClasificar } from '../../servicios/dias-de-cuadrilla.tipos';
import { apiNovedades, type MotivoDeAusencia } from '../../servicios/novedades.api';
import { usarClaveDeEnvio } from '../novedades/clave-de-envio';
import { ausenciaDe } from './edicion-de-faltas';

/** La lista de faltas y permisos sin clasificar, con el motivo elegido en cada una. */
export function usarFaltas() {
  const avisos = usarAvisos();
  const carga = usarCarga(() => apiDiasDeCuadrilla.faltas(), [], 'No se pudieron traer las faltas.');
  const motivos = reactive<Record<string, MotivoDeAusencia | null>>({});
  const enviando = ref<string | null>(null);
  const clave = usarClaveDeEnvio();

  async function registrar(falta: FaltaPorClasificar): Promise<void> {
    const motivo = motivos[falta.asistenciaId];
    if (!motivo || enviando.value) return;
    enviando.value = falta.asistenciaId;
    const novedad = ausenciaDe(falta, motivo);
    try {
      await apiNovedades.registrarDeCampo([novedad], clave.para(novedad));
      clave.olvidar();
      avisos.exito(`Quedó anotada la ausencia de ${falta.nombre}.`);
      await carga.cargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo anotar la ausencia.');
    } finally {
      enviando.value = null;
    }
  }

  return { ...carga, motivos, enviando, registrar };
}
