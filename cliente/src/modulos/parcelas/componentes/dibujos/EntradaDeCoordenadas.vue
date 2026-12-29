<script setup lang="ts">
import { computed, useId } from 'vue';
import { Eye } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { OPCIONES_DE_SISTEMA, type SistemaEscrito } from '../../composables/dibujos/sistemas';
import type { TablaEntendida } from '../../composables/dibujos/tabla-de-coordenadas';
import FilasEntendidas from './FilasEntendidas.vue';

const props = defineProps<{ entendida: TablaEntendida; convirtiendo: boolean; volteadas: boolean }>();
const emit = defineEmits<{ convertir: [] }>();
const texto = defineModel<string>('texto', { required: true });
const sistema = defineModel<SistemaEscrito | null>('sistema', { required: true });
const id = useId();
const lista = computed(
  () => sistema.value !== null && props.entendida.problemas.length === 0 && props.entendida.filas.length > 0,
);
</script>

<template>
  <TarjetaBase>
    <form class="space-y-4" @submit.prevent="emit('convertir')">
      <CampoSelector
        v-model="sistema"
        etiqueta="¿En qué sistema están las coordenadas?"
        :opciones="OPCIONES_DE_SISTEMA"
        texto-vacio="Elija el sistema"
        ayuda="Suele decirlo el plano, cerca del cuadro de coordenadas."
        requerido
      />
      <div class="flex flex-col gap-1.5">
        <label :for="id" class="text-sm font-medium">Puntos, en el orden en que se recorre el terreno</label>
        <textarea
          :id="id"
          v-model="texto"
          rows="8"
          spellcheck="false"
          autocapitalize="none"
          :aria-describedby="`${id}-ayuda`"
          :placeholder="'1, 498567.47, 1618268.72\n2, 498667.47, 1618268.72\n3, 498667.47, 1618368.72'"
          class="rounded-lg border-0 bg-white px-3 py-2.5 font-mono text-base ring-1 ring-tierra-200 focus:ring-2 focus:ring-campo-500 sm:text-sm dark:bg-tierra-800 dark:ring-tierra-700"
        />
        <p :id="`${id}-ayuda`" class="text-xs text-tierra-600 dark:text-tierra-300">
          Una fila por punto: nombre (si tiene), X (este), Y (norte). Puede pegarlas desde Excel.
        </p>
      </div>
      <div v-if="entendida.problemas.length" role="alert" class="space-y-1 text-sm text-red-700 dark:text-red-300">
        <p v-for="problema in entendida.problemas" :key="problema">{{ problema }}</p>
      </div>
      <FilasEntendidas v-if="entendida.filas.length" :filas="entendida.filas" :volteadas="volteadas" />
      <BotonBase tipo="submit" :icono="Eye" :cargando="convirtiendo" :deshabilitado="!lista" class="w-full sm:w-auto">
        Ver el dibujo
      </BotonBase>
    </form>
  </TarjetaBase>
</template>
