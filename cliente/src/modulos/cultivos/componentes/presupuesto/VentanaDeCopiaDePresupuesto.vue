<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';

/** Copiar el presupuesto de otro ciclo: dice antes que se suma a lo que ya hay y que los meses se corren. */
defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  ciclos: OpcionDeRegistro[];
  ciclo: string;
}>();
const emit = defineEmits<{ cerrar: []; copiar: [] }>();
const copia = defineModel<{ abierta: boolean; desdeCicloId: string | null }>({ required: true });
</script>

<template>
  <VentanaModal :abierta="copia.abierta" titulo="Copiar presupuesto de otro ciclo" @cerrar="emit('cerrar')">
    <form id="form-copia" class="space-y-4" @submit.prevent="emit('copiar')">
      <CampoSelector
        v-model="copia.desdeCicloId"
        etiqueta="Copiar desde"
        :opciones="ciclos"
        requerido
        :error="errores.desdeCicloId"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Los renglones de ese ciclo se <strong>suman</strong> a los que «{{ ciclo }}» ya tiene; no se borra nada. Los
        meses se corren según la diferencia entre las fechas de siembra de los dos ciclos. Después puede ajustar cada
        renglón.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-copia" :cargando="enviando" :deshabilitado="!copia.desdeCicloId">
        Copiar renglones
      </BotonBase>
    </template>
  </VentanaModal>
</template>
