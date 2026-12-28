<script setup lang="ts">
import { textoDeAvisoDeRecibo } from '../../composables/planillas/avisos-de-recibo';

/** En una de Bono 14: quiénes se calcularon con datos incompletos y qué le falta a cada quien. */
defineProps<{ personas: { trabajadorId: string; nombre: string; avisos: string[] }[] }>();
</script>

<template>
  <section v-if="personas.length" class="space-y-2 rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
    <h3 class="font-medium">Calculadas con datos incompletos</h3>
    <ul class="max-h-48 space-y-2 overflow-y-auto">
      <li v-for="persona in personas" :key="persona.trabajadorId">
        <span class="font-medium">{{ persona.nombre }}</span>
        <ul class="list-disc pl-5">
          <li v-for="codigo in persona.avisos" :key="codigo">{{ textoDeAvisoDeRecibo(codigo) }}</li>
        </ul>
      </li>
    </ul>
    <p class="text-tierra-600 dark:text-tierra-300">
      Nadie queda fuera: si completa los datos, prepare otra vez desde «Bono 14» y se paga la diferencia.
    </p>
  </section>
</template>
