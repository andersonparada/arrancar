<script setup lang="ts">
import type { PersonasDeLaCuenta } from '../../servicios/avisos-de-la-cuenta.api';

defineProps<{ personas: PersonasDeLaCuenta }>();
</script>

<template>
  <dl class="space-y-2">
    <div v-if="personas.propietarioDelAlta">
      <dt class="font-semibold">Se le abrió la cuenta a</dt>
      <dd>{{ personas.propietarioDelAlta }}</dd>
    </div>
    <div>
      <dt class="font-semibold">Tienen acceso total</dt>
      <dd v-for="nombre in personas.conAccesoTotal" :key="nombre">{{ nombre }}</dd>
    </div>
    <div v-if="personas.duenos.length">
      <dt class="font-semibold">Dueños de cada empresa</dt>
      <dd v-for="dueno in personas.duenos" :key="`${dueno.empresa}:${dueno.nombre}`">
        {{ dueno.empresa }}: {{ dueno.nombre }}
      </dd>
      <dd>A un dueño que no corresponde lo retira soporte: pídaselo.</dd>
    </div>
  </dl>
</template>
