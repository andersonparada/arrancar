<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { usarFormularioDeLote } from '../../composables/lotes/usar-formulario-de-lote';
import type { EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import type { Lote } from '../../servicios/lotes.api';
import CamposDeLote from '../lotes/CamposDeLote.vue';

/**
 * El formulario de siempre de un lote, encima de la ventana que lo pidió: lo escrito allí no se pierde. Se monta al
 * abrirlo, así cada vez empieza con lo que se le propone.
 */
const props = defineProps<{ inicial: Partial<EdicionDeLote> }>();
const emit = defineEmits<{ cerrar: []; creado: [lote: Lote] }>();
const { edicion, cargando, enviando, errores, guardar, fincas, terceros, instalaciones, habilitadas, unidad } =
  usarFormularioDeLote(null, props.inicial);

async function crear(): Promise<void> {
  const lote = await guardar();
  if (lote) emit('creado', lote);
}
</script>

<template>
  <VentanaModal abierta titulo="Crear lote para los lechones" encima ancha @cerrar="emit('cerrar')">
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <form v-else id="form-lote-de-la-camada" @submit.prevent="crear">
      <CamposDeLote
        v-model="edicion"
        :errores="errores"
        :fincas="fincas"
        :terceros="terceros"
        :instalaciones="instalaciones"
        :habilitadas="habilitadas"
        :unidad="unidad"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-lote-de-la-camada" :cargando="enviando">Crear y usar este lote</BotonBase>
    </template>
  </VentanaModal>
</template>
