import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { Lote } from '../../servicios/lotes.api';
import { apiSuministros } from '../../servicios/suministros.api';
import { usarReferenciasDeDescarga } from '../descarga/usar-referencias-de-descarga';
import {
  datosDeSuministro,
  erroresDeSuministro,
  existenciaElegida,
  opcionesDeAlimentos,
  resumenDeSuministro,
  suministroNuevo,
  type EdicionDeSuministro,
} from './edicion-de-suministro';

type Referencias = ReturnType<typeof usarReferenciasDeDescarga>;

/** Lo que se escribe y los errores de la ventana; al cambiar de bodega se olvida el alimento elegido. */
function usarEdicion() {
  const formulario = usarFormulario();
  const edicion = ref<EdicionDeSuministro>(suministroNuevo());
  watch(
    () => edicion.value.bodegaId,
    () => (edicion.value.existencia = null),
  );

  function abrir(loteId: string | null): void {
    edicion.value = { ...suministroNuevo(loteId), abierta: true };
    formulario.errores.value = {};
  }

  return { edicion, abrir, ...formulario };
}

/** Lo que se le muestra al operador mientras escribe: la frase de qué va a pasar y las opciones de bodega y alimento. */
function usarVistaDelSuministro(edicion: Ref<EdicionDeSuministro>, referencias: Referencias, lotes: () => Lote[]) {
  const alimento = computed(() => existenciaElegida(referencias.existencias.value, edicion.value.existencia));
  const resumen = computed(() =>
    resumenDeSuministro(edicion.value, {
      alimento: alimento.value,
      bodega: referencias.nombreDeBodega(edicion.value.bodegaId),
      lote: lotes().find((lote) => lote.id === edicion.value.loteId)?.nombre ?? null,
    }),
  );
  const bodegas = computed(() => [
    { valor: null, texto: 'Elija la bodega' },
    ...referencias.opcionesDeBodegas.value.slice(1),
  ]);
  return { resumen, bodegas, alimentos: computed(() => opcionesDeAlimentos(referencias.existencias.value)) };
}

/**
 * La ventana de dar alimento a un lote: se elige el lote, la bodega y, de lo que hay en ella, el alimento. Antes de
 * guardar muestra una frase con lo que va a pasar. Al guardar avisa y recarga la lista.
 */
export function usarVentanaDeSuministro(lotes: () => Lote[], recargar: () => Promise<void>) {
  const { edicion, abrir, enviando, errores, enviar } = usarEdicion();
  const referencias = usarReferenciasDeDescarga({ bodegaId: () => edicion.value.bodegaId, articuloId: () => null });

  async function guardar(): Promise<void> {
    const datos = datosDeSuministro(edicion.value, referencias.existencias.value);
    const loteId = edicion.value.loteId;
    if (!datos || !loteId) {
      errores.value = erroresDeSuministro(edicion.value);
      return;
    }
    if (!(await enviar(() => apiSuministros.registrar(loteId, datos)))) return;
    usarAvisos().exito('Alimento registrado y descontado de la bodega.');
    edicion.value.abierta = false;
    await recargar();
  }

  return {
    edicion,
    enviando,
    errores,
    referencias,
    abrir,
    guardar,
    ...usarVistaDelSuministro(edicion, referencias, lotes),
  };
}
