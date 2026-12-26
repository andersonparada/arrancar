<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { CambioDeLotes } from '../../composables/lotes-de-la-linea';
import type { ParteEnPantalla } from '../../composables/lotes-en-pantalla';

/**
 * De qué lotes sale un producto: a la vista lo propuesto; «Cambiar lotes» abre cuánto sale de cada uno. En el celular,
 * «Todo de este» lo resuelve con un toque.
 */
const props = defineProps<{ parte: ParteEnPantalla }>();
const emit = defineEmits<{ cambio: [cambio: CambioDeLotes] }>();

const abierto = ref(false);
const sinLotes = computed(() => props.parte.lotes.length === 0);
const marcarFuera = (evento: Event) =>
  emit('cambio', { tipo: 'fuera', marcada: (evento.target as HTMLInputElement).checked });
</script>

<template>
  <fieldset class="space-y-2 rounded-lg p-3 text-sm ring-1 ring-tierra-200 dark:ring-tierra-700">
    <legend class="px-1 font-medium">Lotes de {{ parte.nombre }}</legend>
    <p v-if="parte.fueraDeLista" role="status">El lote se elegirá después, al descargar la venta.</p>
    <p v-else-if="sinLotes" role="alert">No hay lotes con existencia.</p>
    <template v-else>
      <p v-if="parte.revisarSiembra" class="text-amber-800 dark:text-amber-300">Revise de qué siembra sale.</p>
      <ul v-if="parte.resumen.length > 0" class="space-y-1">
        <li v-for="texto in parte.resumen" :key="texto" class="break-words">{{ texto }}</li>
      </ul>
      <p v-else>Sin lote elegido.</p>
      <BotonBase variante="secundario" class="w-full" :aria-expanded="abierto" @click="abierto = !abierto">
        {{ abierto ? 'Listo' : 'Cambiar lotes' }}
      </BotonBase>
      <div v-if="abierto" class="space-y-3">
        <div v-for="lote in parte.lotes" :key="lote.id" class="space-y-1">
          <CampoTexto
            :model-value="lote.escrito"
            :etiqueta="lote.texto"
            modo-de-entrada="decimal"
            autocompletar="off"
            :solo-lectura="lote.bloqueado"
            @update:model-value="emit('cambio', { tipo: 'escribir', loteId: lote.id, texto: String($event ?? '') })"
          />
          <BotonBase
            variante="fantasma"
            class="w-full"
            :deshabilitado="lote.bloqueado"
            @click="emit('cambio', { tipo: 'de_uno', loteId: lote.id })"
          >
            Todo de este lote
          </BotonBase>
        </div>
        <BotonBase
          v-if="parte.modo !== 'propuesto'"
          variante="fantasma"
          class="w-full"
          @click="emit('cambio', { tipo: 'proponer' })"
        >
          Volver al reparto propuesto
        </BotonBase>
      </div>
    </template>
    <label v-if="parte.permiteFuera && !sinLotes" class="flex min-h-11 items-center gap-2">
      <input
        type="checkbox"
        class="size-5 rounded accent-campo-600"
        :checked="parte.fueraDeLista"
        @change="marcarFuera"
      />
      El lote no está en la lista
    </label>
  </fieldset>
</template>
