import { reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiTraslados, type EstadoDeTraslado, type Traslado } from '../../servicios/traslados.api';
import { erroresSinMotivo } from '../salidas/usar-anulacion';
import { numeroDeTraslado } from './detalles-de-traslado';

/** La ventana de anular: el traslado y el motivo que el operador escribe. */
export interface EdicionDeAnulacion {
  abierta: boolean;
  traslado: Traslado | null;
  motivo: string;
}

/** Anular un traslado: pide el motivo, avisa qué pasa con los animales y recarga la lista. */
function usarAnulacion(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacion>({ abierta: false, traslado: null, motivo: '' });

  function abrir(traslado: Traslado): void {
    edicion.value = { abierta: true, traslado, motivo: '' };
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const { traslado, motivo } = edicion.value;
    const falta = erroresSinMotivo(motivo);
    if (falta) return void (errores.value = falta);
    if (!traslado || !(await enviar(() => apiTraslados.anular(traslado.id, motivo.trim())))) return;
    avisos.exito(`Traslado ${numeroDeTraslado(traslado)} anulado: los animales volvieron a su ubicación anterior.`);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los traslados, del más reciente al más antiguo, con filtro de estado y la anulación. */
export function usarTraslados() {
  const filtro = reactive<{ estado: EstadoDeTraslado | null }>({ estado: null });
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(
    () => apiTraslados.listar({ estado: filtro.estado ?? undefined }),
    [] as Traslado[],
    'No se pudieron cargar los traslados.',
  );
  watch(filtro, cargar);

  return { filtro, registros, cargando, ...usarAnulacion(cargar) };
}
