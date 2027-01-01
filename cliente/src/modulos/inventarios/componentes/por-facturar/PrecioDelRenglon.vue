<script setup lang="ts" generic="Precio extends PrecioEscrito">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { PrecioEscrito } from '../../composables/por-facturar/edicion-de-me-llego';

/** Lo que dice el vale del precio de una línea; los galones solo si es combustible. */
defineProps<{ errorDeMonto?: string; errorDeGalones?: string; combustibles: OpcionDeRegistro[] }>();
const renglon = defineModel<Precio>({ required: true });
</script>

<template>
  <div class="space-y-3">
    <CampoTexto
      v-model="renglon.monto"
      etiqueta="Total de este producto (Q)"
      ayuda="No el precio de cada uno: 40 sacos a Q280 son Q11,200."
      modo-de-entrada="decimal"
      :error="errorDeMonto"
    />
    <label class="flex min-h-11 items-center gap-2 text-sm">
      <input v-model="renglon.precioConIva" type="checkbox" class="size-5" />
      El precio incluye IVA
    </label>
    <div v-if="combustibles.length > 1" class="grid gap-3 sm:grid-cols-2">
      <CampoSelector v-model="renglon.combustibleId" etiqueta="Combustible" :opciones="combustibles" />
      <CampoTexto
        v-if="renglon.combustibleId"
        v-model="renglon.galones"
        etiqueta="Galones"
        modo-de-entrada="decimal"
        :error="errorDeGalones"
      />
    </div>
  </div>
</template>
