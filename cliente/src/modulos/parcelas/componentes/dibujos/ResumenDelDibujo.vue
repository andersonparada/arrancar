<script setup lang="ts">
import { computed } from 'vue';
import { Save, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { contornoDe, dibujoDeLaCaminata, type Caminata } from '../../composables/dibujos/caminata';
import { cruceDe } from '../../composables/dibujos/cruces';
import {
  areaAproximada,
  areaM2,
  lados,
  margenDeRecorridoM2,
  margenM2,
  ROTULO_DE_MEDIDA,
} from '../../composables/dibujos/figura';
import type { AjustesDeSuperficie } from '../../composables/superficie/unidades-de-superficie';

/** Lo que se va a guardar, antes de enviarlo. */
const props = defineProps<{
  caminata: Caminata;
  ajustes: AjustesDeSuperficie;
  enviando: boolean;
  problema: string | null;
}>();
const emit = defineEmits<{ guardar: []; descartar: [] }>();

const cruce = computed(() => cruceDe(props.caminata));
const resumen = computed(() => {
  const orilla = contornoDe(props.caminata);
  const { esquinas, precision } = dibujoDeLaCaminata(props.caminata, { claveDeIdempotencia: '', hechoEl: '' });
  const margen = esquinas
    ? margenM2(
        orilla,
        esquinas.map(({ precisionM }) => precisionM),
      )
    : margenDeRecorridoM2(orilla, precision?.tipicaM ?? 0);
  return {
    area: areaAproximada(areaM2(orilla), margen, props.ajustes),
    perimetro: Math.round(lados(orilla, true).reduce((suma, largo) => suma + largo, 0)),
  };
});
</script>

<template>
  <section class="space-y-3" aria-labelledby="titulo-del-resumen">
    <h2 id="titulo-del-resumen" class="text-lg font-semibold">Revise antes de guardar</h2>
    <p class="text-xl font-semibold">{{ resumen.area }}</p>
    <p class="text-sm">
      {{ caminata.esquinas.length }} esquinas · perímetro {{ resumen.perimetro }} m · al volver a la primera quedó a
      {{ caminata.errorDeCierreM }} m.
    </p>
    <p class="text-sm font-medium text-amber-800 dark:text-amber-300">{{ ROTULO_DE_MEDIDA }}</p>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Guardar el dibujo no cambia la superficie de la parcela. Eso se decide después, con «Usar esta área».
    </p>
    <p v-if="cruce" role="alert" class="text-sm font-semibold text-red-700 dark:text-red-300">{{ cruce }}</p>
    <p v-if="problema" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ problema }}</p>
    <div class="flex flex-col gap-2 sm:flex-row">
      <BotonBase
        :icono="Save"
        :cargando="enviando"
        :deshabilitado="Boolean(cruce)"
        class="w-full sm:w-auto"
        @click="emit('guardar')"
      >
        {{ problema ? 'Reintentar' : 'Guardar dibujo' }}
      </BotonBase>
      <BotonBase variante="fantasma" :icono="Trash2" @click="emit('descartar')">Descartar</BotonBase>
    </div>
  </section>
</template>
