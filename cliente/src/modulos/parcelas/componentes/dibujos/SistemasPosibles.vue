<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { NOMBRES_DE_SISTEMA, resumenDeLectura } from '../../composables/dibujos/sistemas';
import type { LecturaDeSistema, SistemaPlano } from '../../servicios/dibujos.api';

/** Cuando no se sabe el sistema: dónde quedaría con cada uno; decide el usuario. */
defineProps<{ lecturas: LecturaDeSistema[] }>();
const emit = defineEmits<{ usar: [sistema: SistemaPlano] }>();
</script>

<template>
  <TarjetaBase>
    <div class="space-y-3">
      <h2 class="text-lg font-semibold">¿Cuál queda donde está la parcela?</h2>
      <ul class="space-y-2">
        <li
          v-for="lectura in lecturas"
          :key="lectura.sistema"
          class="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p>
            <strong>{{ NOMBRES_DE_SISTEMA[lectura.sistema] }}.</strong> {{ resumenDeLectura(lectura) }}
          </p>
          <BotonBase
            v-if="lectura.figura.geometria"
            variante="secundario"
            pequeno
            :aria-label="`Usar ${NOMBRES_DE_SISTEMA[lectura.sistema]}`"
            @click="emit('usar', lectura.sistema)"
          >
            Usar
          </BotonBase>
        </li>
      </ul>
    </div>
  </TarjetaBase>
</template>
