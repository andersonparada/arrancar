<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { notaDeLosPasos, pasosEscritos } from '../../composables/vacaciones/pasos-para-anular';
import type { PasoParaAnular } from '../../servicios/vacaciones.api';

/** Por qué todavía no se anulan unas vacaciones y qué hacer, en orden. */
const props = defineProps<{ bloqueo: { fechas: string; pasos: PasoParaAnular[] } | null }>();
const emit = defineEmits<{ cerrar: [] }>();

const { puede } = usarSesion();
const abre = puede('planilla.planillas.ver');
const pasos = computed(() => (props.bloqueo ? pasosEscritos(props.bloqueo.pasos, abre) : []));
const nota = computed(() => (props.bloqueo ? notaDeLosPasos(props.bloqueo.pasos) : ''));
</script>

<template>
  <VentanaModal
    :abierta="bloqueo !== null"
    titulo="Todavía no se pueden anular"
    enfocar-titulo
    @cerrar="emit('cerrar')"
  >
    <div v-if="bloqueo" class="space-y-3 text-sm">
      <p>Las vacaciones del {{ bloqueo.fechas }} ya se usaron en una planilla. Haga esto, en este orden:</p>
      <ol class="list-decimal space-y-2 pl-5">
        <li v-for="paso in pasos" :key="paso.texto">
          {{ paso.texto }}
          <RouterLink
            v-if="paso.enlace"
            :to="paso.enlace.ruta"
            class="font-medium text-campo-700 underline dark:text-campo-300"
          >
            {{ paso.enlace.texto }}
          </RouterLink>
        </li>
      </ol>
      <p v-if="nota" class="text-tierra-600 dark:text-tierra-300">{{ nota }}</p>
      <p class="text-tierra-600 dark:text-tierra-300">
        Si no tiene permiso para algún paso, pídaselo a quien aprueba las planillas.
      </p>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cerrar</BotonBase>
    </template>
  </VentanaModal>
</template>
