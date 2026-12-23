<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { enlacesDelReparto } from '../../composables/jornadas/enlaces-del-reparto';
import type { usarReparto } from '../../composables/jornadas/usar-reparto';
import type { Jornada } from '../../servicios/jornadas.api';

/** Siempre a la vista: lo que falta para cuadrar, y los atajos para llenarlo. */
defineProps<{ reparto: ReturnType<typeof usarReparto>; jornada: Jornada }>();
const sesion = usarSesion();
const { corregirJornada } = enlacesDelReparto(sesion.puede);
</script>

<template>
  <div
    class="sticky top-0 z-20 space-y-2 rounded-2xl bg-white/95 p-3 ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
  >
    <p class="font-semibold" role="status">{{ reparto.textoDeLaBarra.value }}</p>
    <div class="flex flex-wrap gap-2">
      <BotonBase
        v-if="jornada.unidades !== null"
        variante="secundario"
        pequeno
        :deshabilitado="!reparto.partes.value.length"
        @click="reparto.dividirUnidades"
      >
        {{ reparto.modo === 'segun_jornales' ? 'Repartir según los jornales' : 'Repartir en partes iguales' }}
      </BotonBase>
      <BotonBase v-if="reparto.partes.value.length" variante="fantasma" pequeno @click="reparto.quitarATodas">
        Quitar a todas
      </BotonBase>
    </div>
    <p v-if="reparto.errores.value.asistentes" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ reparto.errores.value.asistentes }}
    </p>
    <p v-if="reparto.cambiada.value" class="flex flex-wrap items-center gap-2 text-sm" role="alert">
      Alguien cambió la jornada. Lo que llenó sigue aquí.
      <BotonBase variante="secundario" pequeno @click="reparto.recargar">Volver a cargar la jornada</BotonBase>
    </p>
    <p class="text-xs text-tierra-500">
      La jornada es de {{ jornada.personas }} persona(s). Si fueron más o menos,
      <RouterLink
        v-if="corregirJornada"
        :to="{ name: 'planilla.jornadas.nueva', query: { corrige: jornada.id } }"
        class="underline"
      >
        corrija primero la jornada</RouterLink
      ><template v-else>pida que corrija la jornada quien puede anularla</template>.
    </p>
  </div>
</template>
