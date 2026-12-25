<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { opcionesDeActivos, type EdicionDeLigadura } from '../../composables/carga-inicial/edicion-de-ligadura';
import type { CargaDePlantacion } from '../../servicios/carga-inicial.api';

/** La plantación ya producía al empezar: elegir su activo y desde cuándo, diciendo dónde queda el costo. */
const props = defineProps<{
  lectura: CargaDePlantacion;
  errores: Record<string, string>;
  enviando: boolean;
  plantacion: string;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeLigadura>({ required: true });
const opciones = computed(() => opcionesDeActivos(props.lectura.activos ?? []));
const ayudaDeLaFecha = computed(
  () => `Antes del ${formatearFecha(props.lectura.fechaDeInicio)}, el día en que la empresa empezó.`,
);
const impedimento = computed(() => {
  if (props.lectura.activos === null) return 'Para elegir el activo necesita permiso para ver los activos fijos.';
  if (opciones.value.length) return null;
  return 'No hay un activo libre. Registre primero la plantación como saldo inicial en sus activos fijos y vuelva aquí.';
});
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="La plantación ya producía" @cerrar="emit('cerrar')">
    <form id="form-ligadura" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm">
        «{{ plantacion }}» queda en producción y ligada a su activo. El costo de esta plantación ya está en ese activo,
        entre sus activos fijos: no lo cargue otra vez en Cultivos. Su ciclo de formación se cierra sin mover dinero.
      </p>
      <p
        v-if="impedimento"
        class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      >
        {{ impedimento }}
      </p>
      <template v-else>
        <CampoSelector
          v-model="edicion.activoId"
          etiqueta="Activo fijo"
          :opciones="opciones"
          texto-vacio="Elija el activo"
          requerido
        />
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Produce desde"
          tipo="date"
          requerido
          :ayuda="ayudaDeLaFecha"
          :error="errores.fechaDeInicioDeProduccion"
        />
      </template>
      <p v-if="errores.general" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.general }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No ligar</BotonBase>
      <BotonBase v-if="!impedimento" tipo="submit" form="form-ligadura" :cargando="enviando">Ligar el activo</BotonBase>
    </template>
  </VentanaModal>
</template>
