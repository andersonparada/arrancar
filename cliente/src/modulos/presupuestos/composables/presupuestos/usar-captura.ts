import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPresupuestos } from '../../servicios/presupuestos.api';
import { capturaDeFila, capturaNueva, faltantesDe, renglonesDeCaptura, type Captura } from './captura';
import type { Fila } from './filas';

interface Contexto {
  presupuestoId: string;
  meses: Ref<string[]>;
  recargar: () => Promise<void>;
}

const hecho = (cuantos: number, cambio: boolean) =>
  `${cambio ? 'Cambiado' : 'Anotado'} en ${cuantos === 1 ? 'un mes' : `${cuantos} meses`}.`;

/** Carga una línea en el formulario para cambiarla; si sus meses no son parejos, lo explica. */
function cargadorDeFilas(captura: Ref<Captura>, meses: Ref<string[]>) {
  const avisos = usarAvisos();
  return (fila: Fila): boolean => {
    const cargada = capturaDeFila(fila, meses.value);
    if (!cargada) avisos.error('Esta línea tiene meses distintos: cambie cada mes en su casilla.');
    else captura.value = cargada;
    return !!cargada;
  };
}

/** El formulario «Agregar»: se escribe una vez y quedan los renglones de cada mes. */
export function usarCaptura({ presupuestoId, meses, recargar }: Contexto) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const captura = ref<Captura>(capturaNueva(meses.value));
  watch(meses, (nuevos) => (captura.value = capturaNueva(nuevos, captura.value.frecuencia)));

  const cancelar = () => {
    errores.value = {};
    captura.value = capturaNueva(meses.value, captura.value.frecuencia);
  };

  async function guardar(): Promise<void> {
    const faltantes = faltantesDe(captura.value, meses.value);
    if (Object.keys(faltantes).length) return void (errores.value = faltantes);
    const agregar = renglonesDeCaptura(captura.value, meses.value);
    const quitar = captura.value.reemplaza;
    if (!(await enviar(() => apiPresupuestos.lote(presupuestoId, { agregar, quitar })))) return;
    avisos.exito(hecho(agregar.length, quitar.length > 0));
    cancelar();
    await recargar();
  }

  const cambiando = computed(() => captura.value.reemplaza.length > 0);
  const cambiar = cargadorDeFilas(captura, meses);
  return { captura, cambiando, enviando, errores, guardar, cambiar, cancelar };
}
