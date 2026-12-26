<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { NOMBRES_DE_MEDIO_DE_INFORME, tituloDeInforme } from '../../composables/orden/edicion-de-informe';
import type { Informe } from '../../servicios/informes.api';

/** Lo que se ha informado al juzgado; sin acuse no hay cómo probar que lo recibió. */
defineProps<{ informes: Informe[] }>();
const emit = defineEmits<{ acuse: [informe: Informe]; anular: [informe: Informe] }>();
</script>

<template>
  <p v-if="!informes.length" class="text-sm text-tierra-600 dark:text-tierra-300">
    Todavía no se ha anotado ningún informe. Anótelo cuando entregue el escrito, para tener constancia.
  </p>
  <ul v-else class="space-y-2" aria-label="Informes al juzgado">
    <li
      v-for="informe in informes"
      :key="informe.id"
      class="space-y-1 rounded-xl border border-tierra-200 p-3 text-sm dark:border-tierra-700"
    >
      <p class="flex flex-wrap items-center gap-2 font-semibold">
        <span class="min-w-0 wrap-break-word" :class="{ 'line-through': informe.estado === 'anulado' }">
          {{ tituloDeInforme(informe) }}
        </span>
        <InsigniaBase v-if="informe.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
        <InsigniaBase v-else-if="!informe.acuse" tono="trigo">Sin acuse</InsigniaBase>
      </p>
      <p class="text-tierra-600 dark:text-tierra-300">{{ NOMBRES_DE_MEDIO_DE_INFORME[informe.medio] }}</p>
      <p v-if="informe.acuse" class="wrap-break-word">Acuse: {{ informe.acuse }}</p>
      <p v-if="informe.notas" class="wrap-break-word">{{ informe.notas }}</p>
      <p v-if="informe.motivoDeAnulacion" class="wrap-break-word">Se anuló: {{ informe.motivoDeAnulacion }}</p>
      <div
        v-if="informe.estado === 'vigente'"
        v-permiso="'planilla.descuentos.editar'"
        class="flex flex-wrap justify-end gap-2"
      >
        <BotonBase v-if="!informe.acuse" variante="secundario" pequeno @click="emit('acuse', informe)">
          Anotar acuse
        </BotonBase>
        <BotonBase variante="fantasma" pequeno @click="emit('anular', informe)">Se registró por error</BotonBase>
      </div>
    </li>
  </ul>
</template>
