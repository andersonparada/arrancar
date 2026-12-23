import { computed, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPerdidas, type FiltrosDePerdidas, type Perdida } from '../../servicios/perdidas.api';
import { usarOpcionesDeFiltros } from '../aplicaciones/usar-aplicaciones';
import { numeroDePerdida, resumenDeAnulacionDePerdida } from './detalles-de-perdida';
import { usarActaDePerdida } from './usar-acta-de-perdida';

const SIN_PERDIDAS: Perdida[] = [];
const SIN_FILTROS = { cicloId: null, localidadId: null, desde: null, hasta: null };

/** Lo escrito en la ventana de anular una pérdida. */
export interface EdicionDeAnulacionDePerdida {
  abierta: boolean;
  motivo: string;
  perdida: Perdida | null;
}

const CERRADA: EdicionDeAnulacionDePerdida = { abierta: false, motivo: '', perdida: null };

/** Anular una pérdida con su motivo: la ventana dice qué pasa con el costo; al salir bien recarga la lista. */
function usarAnulacionDePerdida(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacionDePerdida>({ ...CERRADA });
  const abrir = (perdida: Perdida) => {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '', perdida };
  };

  async function guardar(): Promise<void> {
    const { perdida, motivo } = edicion.value;
    if (!perdida) return;
    if (!(await enviar(() => apiPerdidas.anular(perdida.id, motivo.trim())))) return;
    avisos.exito(`Pérdida ${numeroDePerdida(perdida)} anulada.`);
    edicion.value = { ...CERRADA };
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  const resumen = () => (edicion.value.perdida ? resumenDeAnulacionDePerdida(edicion.value.perdida) : '');
  return { edicion, enviando, errores, abrir, guardar, cerrar, resumen };
}

/**
 * Las pérdidas con sus filtros (ciclo, localidad y fechas), su anulación y su acta escaneada. Con `cicloFijo` la lista es la de ese ciclo
 * y el filtro de ciclo no se ofrece.
 */
export function usarPerdidas(cicloFijo: string | null = null) {
  const filtros = reactive<FiltrosDePerdidas>({ ...SIN_FILTROS, cicloId: cicloFijo });
  const { datos, cargando, cargar } = usarCarga(
    () => apiPerdidas.listar(filtros),
    SIN_PERDIDAS,
    'No se pudieron cargar las pérdidas.',
  );
  watch(filtros, () => void cargar());
  const hayFiltros = computed(
    () => [filtros.localidadId, filtros.desde, filtros.hasta].some(Boolean) || (!cicloFijo && !!filtros.cicloId),
  );
  const limpiar = () => Object.assign(filtros, { ...SIN_FILTROS, cicloId: cicloFijo });

  return {
    ...usarOpcionesDeFiltros(cicloFijo === null),
    filtros,
    registros: datos,
    cargando,
    cargar,
    hayFiltros,
    limpiar,
    anulacion: usarAnulacionDePerdida(cargar),
    acta: usarActaDePerdida(cargar),
  };
}
