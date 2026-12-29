<script setup lang="ts">
import { Footprints } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';

/** Antes de pedir la ubicación se dice para qué es y qué se guarda. */
defineProps<{ segundos: number }>();
const emit = defineEmits<{ empezar: [] }>();
</script>

<template>
  <TarjetaBase>
    <div class="space-y-3 text-sm">
      <p>Camine por el borde del terreno y marque cada esquina. En cada una:</p>
      <ol class="list-decimal space-y-1 pl-5">
        <li>Párese en la esquina y toque «Marcar esquina».</li>
        <li>Quédese quieto {{ segundos }} segundos.</li>
        <li>Al terminar la vuelta, regrese a la primera y toque «Cerrar en la primera esquina».</li>
      </ol>
      <p>
        Si un lado es curvo (una orilla de río o de camino), toque «Este lado es curvo» al salir de la esquina, camine
        pegado a la orilla y marque la esquina donde termina.
      </p>
      <p>
        El teléfono le pedirá permiso para ver su ubicación; se apaga al pausar, terminar o salir. Se guardan las
        esquinas del terreno y su nombre como quien lo midió. No se guarda por dónde anduvo.
      </p>
      <p class="text-tierra-600 dark:text-tierra-300">
        Sin señal de internet puede seguir caminando. Para enviar el dibujo sí la necesita, y no cierre la aplicación
        antes de enviarlo.
      </p>
      <BotonBase :icono="Footprints" class="w-full sm:w-auto" @click="emit('empezar')">Empezar</BotonBase>
    </div>
  </TarjetaBase>
</template>
