<script setup lang="ts">
import { computed } from 'vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import { AYUDA_PRODUCCION } from '../ayuda';
import FormularioDeCorreccion from '../componentes/correcciones/FormularioDeCorreccion.vue';
import { usarPedirCorreccion } from '../composables/correcciones/usar-pedir-correccion';
import { tituloDelLote } from '../composables/lotes/textos-de-lote';
import { VENTANAS_PRODUCCION } from '../textos';

const props = defineProps<{ ordenId: string }>();
const p = usarPedirCorreccion(props.ordenId);
const { lote, cargando, edicion, errores, enviando, rechazo, boleta, puedeCorregirse } = p;
const { posibilidad, revisando } = p;
const ventana = VENTANAS_PRODUCCION.corregirPeso;
const volver = computed(() => ({
  texto: 'Volver al lote',
  ruta: { name: 'produccion.lotes.ficha', params: { ordenId: props.ordenId } },
}));
</script>

<template>
  <div v-if="lote">
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="`${tituloDelLote(lote)}. ${ventana.descripcion}`"
      :volver="volver"
      :ayuda="AYUDA_PRODUCCION.corregirPeso"
    />
    <p v-if="!puedeCorregirse" class="text-sm">Este lote está anulado o no dio nada que corregir.</p>
    <p v-else-if="revisando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="posibilidad?.impedimento" class="text-sm" role="alert">{{ posibilidad.impedimento }}</p>
    <p v-if="puedeCorregirse && posibilidad?.nota" class="mb-3 text-sm">{{ posibilidad.nota }}</p>
    <FormularioDeCorreccion
      v-if="puedeCorregirse && !revisando && !posibilidad?.impedimento"
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :boleta="boleta"
      :rechazo="rechazo"
      @elegir-boleta="p.elegirBoleta"
      @pedir="p.pedir"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Lote" :volver="volver" />
</template>
