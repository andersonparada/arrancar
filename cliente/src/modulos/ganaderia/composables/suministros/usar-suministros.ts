import { computed, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiLotes, type Lote } from '../../servicios/lotes.api';
import { apiSuministros, type Suministro } from '../../servicios/suministros.api';
import { tituloDeSuministro } from './detalles-de-suministro';
import { usarVentanaDeSuministro } from './usar-ventana-de-suministro';

/** La ventana de anular: el suministro y el motivo que el operador escribe. */
export interface EdicionDeAnulacionDeSuministro {
  abierta: boolean;
  suministro: Suministro | null;
  motivo: string;
}

/** Anular un suministro: pide el motivo, avisa que la salida de la bodega se deshace y recarga la lista. */
function usarAnulacion(recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacionDeSuministro>({ abierta: false, suministro: null, motivo: '' });

  function abrir(suministro: Suministro): void {
    edicion.value = { abierta: true, suministro, motivo: '' };
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const { suministro, motivo } = edicion.value;
    if (!suministro || !(await enviar(() => apiSuministros.anular(suministro.id, motivo.trim())))) return;
    usarAvisos().exito(`Suministro anulado: «${tituloDeSuministro(suministro)}» volvió a la bodega.`);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los lotes para el filtro y para la ventana; sin permiso de verlos la lista queda vacía. */
function usarLotesParaElegir() {
  const sesion = usarSesion();
  const SIN_LOTES: Lote[] = [];
  const { datos } = usarCarga(
    () => (sesion.puede('ganaderia.lotes.ver') ? apiLotes.listar() : Promise.resolve(SIN_LOTES)),
    SIN_LOTES,
    'No se pudieron cargar los lotes.',
  );
  const porNombre = computed(() => [...datos.value].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
  return {
    lotes: datos,
    opcionesDelFiltro: computed(() => [
      { valor: null, texto: 'Todos los lotes' },
      ...porNombre.value.map((lote) => ({ valor: lote.id, texto: lote.nombre })),
    ]),
    opcionesParaDar: computed(() => [
      { valor: null, texto: 'Elija el lote' },
      ...porNombre.value
        .filter((lote) => lote.estado === 'abierto')
        .map((lote) => ({ valor: lote.id, texto: lote.nombre })),
    ]),
  };
}

/** Los suministros de alimento, del más reciente al más antiguo, con filtro por lote, la ventana de dar y la anulación. */
export function usarSuministros(loteInicial: string | null) {
  const filtro = reactive<{ loteId: string | null }>({ loteId: loteInicial });
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(
    () => apiSuministros.listar({ loteId: filtro.loteId ?? undefined }),
    [] as Suministro[],
    'No se pudieron cargar los suministros.',
  );
  watch(filtro, cargar);
  const deLotes = usarLotesParaElegir();
  const ventana = usarVentanaDeSuministro(() => deLotes.lotes.value, cargar);

  return { filtro, registros, cargando, ...deLotes, ventana, anulacion: usarAnulacion(cargar) };
}
