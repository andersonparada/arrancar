<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { Fila, Seccion } from '../../composables/presupuestos/filas';
import { mesCorto } from '../../composables/presupuestos/meses';
import type { Renglon } from '../../servicios/presupuestos.api';
import CuadriculaDeMeses from './CuadriculaDeMeses.vue';
import FilasEnCelular from './FilasEnCelular.vue';

/** Lo anotado: un rubro a la vez en el celular y los meses en columnas, de doce en doce, en la computadora. */
const props = defineProps<{ secciones: Seccion[]; meses: string[]; editable: boolean; cambiable: boolean }>();
const emit = defineEmits<{
  escribir: [fila: Fila, mes: string, texto: string];
  cambiarRenglon: [renglon: Renglon];
  cambiar: [fila: Fila];
  quitar: [fila: Fila];
}>();
const desde = ref(0);
const visibles = computed(() => props.meses.slice(desde.value, desde.value + 12));
const tramos = computed(() => Array.from({ length: Math.ceil(props.meses.length / 12) }, (_, i) => i * 12));
const nombreDeTramo = (inicio: number) => {
  const tramo = props.meses.slice(inicio, inicio + 12);
  return `${mesCorto(tramo[0]!)} a ${mesCorto(tramo.at(-1)!)}`;
};
</script>

<template>
  <div>
    <div class="md:hidden">
      <FilasEnCelular
        v-bind="props"
        @escribir="(fila, mes, texto) => emit('escribir', fila, mes, texto)"
        @cambiar-renglon="emit('cambiarRenglon', $event)"
        @cambiar="emit('cambiar', $event)"
        @quitar="emit('quitar', $event)"
      />
    </div>
    <div class="hidden space-y-2 md:block">
      <div v-if="tramos.length > 1" class="flex gap-2" role="group" aria-label="Meses a la vista">
        <BotonBase
          v-for="inicio in tramos"
          :key="inicio"
          pequeno
          :variante="inicio === desde ? 'primario' : 'secundario'"
          :aria-pressed="inicio === desde"
          @click="desde = inicio"
        >
          {{ nombreDeTramo(inicio) }}
        </BotonBase>
      </div>
      <CuadriculaDeMeses
        v-bind="props"
        :meses="visibles"
        @escribir="(fila, mes, texto) => emit('escribir', fila, mes, texto)"
        @cambiar-renglon="emit('cambiarRenglon', $event)"
        @cambiar="emit('cambiar', $event)"
        @quitar="emit('quitar', $event)"
      />
    </div>
  </div>
</template>
