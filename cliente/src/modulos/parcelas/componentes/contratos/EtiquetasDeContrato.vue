<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { etiquetasDeContrato } from '../../composables/contratos/detalles-de-contrato';
import { hoyEnIso } from '../../composables/mediciones/edicion-de-medicion';
import type { Contrato } from '../../servicios/contratos.api';

/** Las marcas de un contrato junto a su nombre: si ya no está vigente, si debe inscribirse y si está por vencer. */
const props = defineProps<{ contrato: Contrato }>();
const etiquetas = computed(() => etiquetasDeContrato(props.contrato, hoyEnIso()));
</script>

<template>
  <span v-if="etiquetas.length" class="mt-1 flex flex-wrap gap-1">
    <InsigniaBase v-for="etiqueta in etiquetas" :key="etiqueta.texto" :tono="etiqueta.tono">
      {{ etiqueta.texto }}
    </InsigniaBase>
  </span>
</template>
