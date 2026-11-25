<script setup lang="ts">
import { computed } from 'vue';
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { DIAS_PARA_AVISAR_EL_VENCIMIENTO } from '../../composables/contratos/detalles-de-contrato';
import {
  LADOS_EN_CORTO,
  OPCIONES_DE_CLASE,
  OPCIONES_DE_ESTADO,
} from '../../composables/contratos/opciones-de-contrato';
import type { FiltrosDeLaListaDeContratos } from '../../composables/contratos/filtros-de-contratos';

/** Lo que acota la lista de contratos: estado, lado, clase, localidad, un texto y «por vencer». */
const props = defineProps<{ localidades: { id: string; nombre: string }[]; hayFiltros: boolean }>();
const emit = defineEmits<{ limpiar: [] }>();
const filtros = defineModel<FiltrosDeLaListaDeContratos>({ required: true });

const conTodos = <T extends string>(opciones: Record<T, string>, todos: string) => [
  { valor: null, texto: todos },
  ...opcionesDeLista(opciones, false),
];
const localidades = computed(() => [
  { valor: null, texto: 'Todas las localidades' },
  ...[...props.localidades]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ id, nombre }) => ({ valor: id, texto: nombre })),
]);
</script>

<template>
  <div class="mb-4 space-y-3" role="search" aria-label="Filtrar contratos">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CampoSelector
        v-model="filtros.estado"
        etiqueta="Estado"
        :opciones="conTodos(OPCIONES_DE_ESTADO, 'Todos los estados')"
      />
      <CampoSelector
        v-model="filtros.lado"
        etiqueta="Lado"
        :opciones="conTodos(LADOS_EN_CORTO, 'Recibidos y otorgados')"
      />
      <CampoSelector
        v-model="filtros.clase"
        etiqueta="Clase"
        :opciones="conTodos(OPCIONES_DE_CLASE, 'Todas las clases')"
      />
      <CampoSelector v-model="filtros.localidadId" etiqueta="Localidad" :opciones="localidades" />
    </div>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoTexto v-model="filtros.texto" etiqueta="Buscar por contraparte o número" tipo="search" sin-correccion />
      <CampoInterruptor
        v-model="filtros.porVencer"
        :etiqueta="`Solo los que vencen en ${DIAS_PARA_AVISAR_EL_VENCIMIENTO} días o menos`"
      />
    </div>
    <div v-if="hayFiltros" class="flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="X" @click="emit('limpiar')">Volver a los vigentes</BotonBase>
    </div>
  </div>
</template>
