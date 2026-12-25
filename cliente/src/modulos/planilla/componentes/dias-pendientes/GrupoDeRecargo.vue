<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { aCuantas, tituloDeGrupo, type GrupoDeRecargo } from '../../composables/dias-pendientes/recargo-en-grupo';
import type { PorAtender as Pendiente } from '../../servicios/dias-de-cuadrilla.tipos';
import PorAtender from './PorAtender.vue';

/** Un solo renglón por día y cuadrilla en vez de uno por persona; los nombres quedan a un toque. */
const props = defineProps<{ grupo: GrupoDeRecargo; atiende: boolean }>();
defineEmits<{ pagar: []; atender: [pendiente: Pendiente] }>();
const abierto = ref(false);
const lista = useId();
const titulo = computed(() => tituloDeGrupo(props.grupo));
</script>

<template>
  <div class="space-y-2 rounded-xl bg-white p-3 ring-1 ring-tierra-200 dark:bg-tierra-800/60 dark:ring-tierra-700">
    <p class="text-sm font-medium">{{ titulo }}</p>
    <div class="flex flex-wrap gap-2">
      <BotonBase v-if="atiende" pequeno @click="$emit('pagar')">
        Pagar con recargo {{ aCuantas(grupo.pendientes.length) }}
      </BotonBase>
      <BotonBase
        variante="secundario"
        pequeno
        :aria-expanded="abierto"
        :aria-controls="lista"
        @click="abierto = !abierto"
      >
        {{ abierto ? 'Ocultar nombres' : 'Ver nombres' }}
      </BotonBase>
    </div>
    <PorAtender v-if="abierto" :id="lista" :pendientes="grupo.pendientes" @atender="$emit('atender', $event)" />
  </div>
</template>
