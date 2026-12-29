<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeReceta } from '../../composables/recetas/edicion-de-receta';

/** Sueldos, gas, cuánto dura y cómo se prepara. */
const edicion = defineModel<EdicionDeReceta>({ required: true });
const cambiar = (datos: Partial<EdicionDeReceta>): void => void (edicion.value = { ...edicion.value, ...datos });
</script>

<template>
  <div class="space-y-4">
    <div v-permiso="'produccion.costos.ver'" class="space-y-4">
      <CampoTexto
        :model-value="edicion.manoDeObra"
        etiqueta="Sueldos de una vez (opcional)"
        ayuda="Incluya sueldo, IGSS patronal y prestaciones."
        modo-de-entrada="decimal"
        @update:model-value="cambiar({ manoDeObra: $event ?? '' })"
      />
      <CampoTexto
        :model-value="edicion.gastosIndirectos"
        etiqueta="Gas, luz y otros gastos de una vez (opcional)"
        modo-de-entrada="decimal"
        @update:model-value="cambiar({ gastosIndirectos: $event ?? '' })"
      />
    </div>
    <CampoTexto
      :model-value="edicion.diasDeVida"
      etiqueta="¿Cuántos días dura? (opcional)"
      ayuda="Sirve para poner la fecha de vencimiento sola."
      modo-de-entrada="numeric"
      @update:model-value="cambiar({ diasDeVida: ($event ?? '').replace(/\D/g, '') })"
    />
    <CampoTexto
      :model-value="edicion.preparacion"
      etiqueta="Cómo se prepara (opcional)"
      ayuda="Aquí va también lo que no se inventaría, como el agua."
      multilinea
      :longitud-maxima="4000"
      @update:model-value="cambiar({ preparacion: $event ?? '' })"
    />
  </div>
</template>
