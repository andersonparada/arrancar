<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { OPCIONES_DE_PERIODICIDAD } from '../../composables/grupos-de-pago/edicion-de-grupo-de-pago';
import type { EdicionDeGrupoDePago } from '../../composables/grupos-de-pago/edicion-de-grupo-de-pago';

/** Los campos del grupo de pago; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeGrupoDePago>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.codigo" etiqueta="Codigo" requerido :error="errores.codigo" />
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.periodicidad"
      etiqueta="Cada cuánto se paga"
      :opciones="opcionesDeLista(OPCIONES_DE_PERIODICIDAD, false)"
      requerido
      :error="errores.periodicidad"
    />
    <CampoTexto
      v-model="edicion.fechaAncla"
      etiqueta="Fecha ancla (inicio de un período)"
      tipo="date"
      requerido
      :error="errores.fechaAncla"
    />
    <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
  </div>
</template>
