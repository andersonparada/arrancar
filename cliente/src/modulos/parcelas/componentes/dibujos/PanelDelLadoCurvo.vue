<script setup lang="ts">
import { Waypoints } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { Curva } from '../../composables/dibujos/curva';
import type { usarCurva } from '../../composables/dibujos/usar-curva';

/** El lado curvo: empezar a grabarlo, y ante un corte decir cómo seguir. */
defineProps<{ curva: Curva | null; hayEsquinas: boolean; acciones: ReturnType<typeof usarCurva> }>();
</script>

<template>
  <div v-if="curva" class="space-y-2 rounded-lg p-3 text-sm ring-1 ring-campo-600">
    <template v-if="curva.estado === 'cortada'">
      <p role="alert" class="font-semibold">Se cortó la señal (más de 10 segundos). ¿Cómo sigue este lado?</p>
      <div class="grid gap-2 sm:grid-cols-2">
        <BotonBase variante="secundario" @click="acciones.unirConRecta">Unir con recta</BotonBase>
        <BotonBase variante="secundario" @click="acciones.volverAlUltimo">Volver al último punto</BotonBase>
      </div>
    </template>
    <template v-else-if="curva.estado === 'regresando'">
      <p role="status">
        Regrese al último punto grabado (está a unos {{ acciones.distanciaAlUltimo() ?? '—' }} m) y siga desde ahí.
      </p>
      <BotonBase class="w-full" @click="acciones.unirConRecta">Ya estoy ahí</BotonBase>
    </template>
    <p v-else role="status">
      Grabando la orilla ({{ curva.puntos.length }} puntos). Camine pegado al borde y marque la esquina donde termina.
    </p>
    <BotonBase variante="fantasma" pequeno @click="acciones.quitar">Este lado era recto (borrar la orilla)</BotonBase>
  </div>
  <BotonBase v-else-if="hayEsquinas" variante="secundario" :icono="Waypoints" class="w-full" @click="acciones.empezar">
    Este lado es curvo
  </BotonBase>
</template>
