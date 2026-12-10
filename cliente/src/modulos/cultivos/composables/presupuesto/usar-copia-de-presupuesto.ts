import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { apiPresupuesto } from '../../servicios/presupuesto.api';
import { opcionesDeCiclosParaCopiar } from '../siembra/opciones-de-siembra';

/** Los ciclos de los que se puede copiar, que se piden al abrir la ventana (no hacen falta antes). */
function usarCiclosParaCopiar(cicloId: string) {
  const avisos = usarAvisos();
  const ciclos = ref<Ciclo[]>([]);

  async function cargar(): Promise<void> {
    try {
      ciclos.value = await apiCiclos.listar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar los ciclos.');
    }
  }

  return { cargar, opciones: computed(() => opcionesDeCiclosParaCopiar(ciclos.value, cicloId)) };
}

/** Copiar el presupuesto de otro ciclo: suma sus renglones a los de este, con los meses corridos. */
export function usarCopiaDePresupuesto(cicloId: string, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const copia = ref({ abierta: false, desdeCicloId: null as string | null });
  const ciclos = usarCiclosParaCopiar(cicloId);

  async function abrir(): Promise<void> {
    copia.value = { abierta: true, desdeCicloId: null };
    errores.value = {};
    await ciclos.cargar();
  }

  async function copiar(): Promise<void> {
    let copiados = 0;
    const accion = async () =>
      (copiados = (await apiPresupuesto.copiar(cicloId, copia.value.desdeCicloId ?? '')).length);
    if (!(await enviar(accion))) return;
    avisos.exito(`Se sumaron ${copiados} renglones al presupuesto.`);
    copia.value.abierta = false;
    await recargar();
  }

  return { copia, enviando, errores, abrir, copiar, opciones: ciclos.opciones };
}
