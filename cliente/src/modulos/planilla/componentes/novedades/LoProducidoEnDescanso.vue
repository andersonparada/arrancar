<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionEnDescanso } from '../../composables/novedades/edicion-de-trabajo-en-descanso';
import type { Trabajador } from '../../servicios/trabajadores.api';

/** Lo que produjo cada quien que va a destajo: con eso se le paga, y no con la hora mínima. */
defineProps<{ personas: Trabajador[]; conceptos: { valor: string; texto: string }[]; error?: string }>();
const edicion = defineModel<EdicionEnDescanso>({ required: true });
</script>

<template>
  <fieldset class="space-y-2 rounded-xl bg-amber-100 p-3 dark:bg-amber-900/40">
    <legend class="text-sm font-medium">Lo que produjeron (a destajo)</legend>
    <p class="text-sm">
      Se paga lo producido con 50 % más, y nunca menos que la hora mínima. Si lo deja vacío, la planilla no se aprueba
      hasta que lo diga allí (o que hizo otra labor por hora o por día).
    </p>
    <CampoSelector
      v-model="edicion.conceptoId"
      etiqueta="Qué produjeron"
      :opciones="conceptos"
      texto-vacio="Elija el concepto"
      :ayuda="conceptos.length ? undefined : 'No hay conceptos por unidad: créelo en «Conceptos».'"
    />
    <CampoTexto
      v-for="persona in personas"
      :key="persona.id"
      v-model="edicion.producido[persona.id]"
      :etiqueta="`Unidades de ${persona.nombre}`"
      modo-de-entrada="decimal"
    />
    <p v-if="error" class="text-sm text-red-700 dark:text-red-300" role="alert">{{ error }}</p>
  </fieldset>
</template>
