<script setup lang="ts">
import { computed } from 'vue';
import { Info, TriangleAlert } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { cifrasDelCuadre, textoDelCorte } from '../../composables/saldos-iniciales/estado-de-la-carga';
import type { CuadreDeSaldosIniciales } from '../../servicios/tipos-de-saldos-iniciales';

/** El día del corte, el cuadre, los avisos del cierre de la carga y por qué no se puede cambiar, si es el caso. */
const props = defineProps<{ cuadre: CuadreDeSaldosIniciales; motivo: string | null }>();
const corte = computed(() => textoDelCorte(props.cuadre.carga));
const cifras = computed(() => cifrasDelCuadre(props.cuadre.revision));
</script>

<template>
  <TarjetaBase class="space-y-3">
    <p v-if="corte" class="font-semibold">{{ corte }}</p>
    <dl v-if="cifras.length" class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3" aria-live="polite">
      <div v-for="cifra in cifras" :key="cifra.clave">
        <dt class="text-xs text-tierra-500">{{ cifra.etiqueta }}</dt>
        <dd class="font-semibold">{{ cifra.valor }}</dd>
      </div>
    </dl>
    <ul v-if="cuadre.revision?.hallazgos.length" class="space-y-1 text-sm" aria-label="Avisos antes de cerrar la carga">
      <li v-for="hallazgo in cuadre.revision.hallazgos" :key="hallazgo.codigo" class="flex items-start gap-2">
        <TriangleAlert class="mt-0.5 size-4 shrink-0 text-trigo-700 dark:text-trigo-300" aria-hidden="true" />
        <span>{{ hallazgo.mensaje }}</span>
      </li>
    </ul>
    <p
      v-if="motivo"
      role="status"
      class="flex items-start gap-2 rounded-lg bg-tierra-100 px-3 py-2 text-sm dark:bg-tierra-700/50"
    >
      <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{{ motivo }}</span>
    </p>
  </TarjetaBase>
</template>
