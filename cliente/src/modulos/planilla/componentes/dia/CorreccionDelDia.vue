<script setup lang="ts">
import { computed } from 'vue';
import { Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { algunosNombres } from '../../composables/dia/textos-del-dia';
import type { DiaGuardado } from '../../servicios/dias-de-cuadrilla.tipos';

/** Avisa que se está corrigiendo y ofrece anular, salvo que alguien ya esté en una planilla (lo dice el servidor). */
const props = defineProps<{ dia: DiaGuardado; puedeAnular: boolean }>();
defineEmits<{ anular: [] }>();
const enPlanilla = computed(() => props.dia.personas.filter((p) => p.enPlanilla).map((p) => p.nombre));
</script>

<template>
  <div class="space-y-2 rounded-2xl bg-trigo-300/30 p-4 text-sm dark:bg-trigo-500/10" role="status">
    <p class="font-medium">Está corrigiendo un día ya guardado.</p>
    <p v-if="enPlanilla.length">
      {{ algunosNombres(enPlanilla) }} ya {{ enPlanilla.length === 1 ? 'está' : 'están' }} en una planilla: no se puede
      cambiar lo suyo ni anular el día.
    </p>
    <BotonBase v-else-if="puedeAnular" variante="fantasma" pequeno :icono="Trash2" @click="$emit('anular')">
      Anular el día
    </BotonBase>
  </div>
</template>
