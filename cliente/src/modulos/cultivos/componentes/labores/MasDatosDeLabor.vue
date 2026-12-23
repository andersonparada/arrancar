<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeLabor } from '../../composables/labores/edicion-de-labor';

/** «Más datos» plegado: máquina y horas, área trabajada, tarifa del jornal (si puede cambiarla) y observaciones. */
defineProps<{
  errores: Record<string, string>;
  maquinas: OpcionDeRegistro[] | null;
  puedeCambiarTarifa: boolean;
}>();
const edicion = defineModel<EdicionDeLabor>({ required: true });
</script>

<template>
  <details class="rounded-xl ring-1 ring-tierra-200 dark:ring-tierra-700">
    <summary
      class="min-h-12 cursor-pointer px-4 py-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
    >
      Más datos ({{ maquinas ? 'máquina, área, observaciones' : 'área, observaciones' }})
    </summary>
    <div class="space-y-4 border-t border-tierra-200 p-4 dark:border-tierra-700">
      <template v-if="maquinas">
        <CampoSelector
          v-model="edicion.activoFijoId"
          etiqueta="Máquina"
          :opciones="maquinas"
          :error="errores.activoFijoId"
        />
        <CampoTexto
          v-if="edicion.activoFijoId"
          v-model="edicion.horasDeMaquina"
          etiqueta="Horas de máquina"
          modo-de-entrada="decimal"
          requerido
          :error="errores.horasDeMaquina"
        />
      </template>
      <CampoTexto
        v-model="edicion.areaTrabajadaM2"
        etiqueta="Área trabajada (m²)"
        modo-de-entrada="decimal"
        ayuda="Opcional. Escríbala en metros cuadrados."
        :error="errores.areaTrabajadaM2"
      />
      <CampoTexto
        v-if="puedeCambiarTarifa"
        v-model="edicion.tarifa"
        etiqueta="Tarifa del jornal (Q)"
        modo-de-entrada="decimal"
        ayuda="Déjela vacía para usar la tarifa de la empresa. Si escribe otra, queda anotada en la auditoría."
        :error="errores.tarifa"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        contar
        :longitud-maxima="300"
        :error="errores.observaciones"
      />
    </div>
  </details>
</template>
