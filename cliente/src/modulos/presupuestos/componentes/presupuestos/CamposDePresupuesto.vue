<script setup lang="ts">
import { computed } from 'vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeInicio, type EdicionDePresupuesto } from '../../composables/presupuestos/edicion-de-datos';

defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDePresupuesto>({ required: true });
const inicios = computed(() => opcionesDeInicio(edicion.value.mesInicial));
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoTexto
      v-model="edicion.nombre"
      class="sm:col-span-2"
      etiqueta="Nombre"
      requerido
      :error="errores.nombre"
      ayuda="Para reconocerlo, por ejemplo «Gastos 2027»."
    />
    <CampoSelector
      v-model="edicion.mesInicial"
      etiqueta="Empieza en"
      requerido
      :opciones="inicios"
      :error="errores.mesInicial"
    />
    <CampoNumero
      v-model="edicion.meses"
      etiqueta="Cuántos meses dura"
      requerido
      :error="errores.meses"
      ayuda="De 1 a 24. Lo usual es 12."
    />
  </div>
</template>
