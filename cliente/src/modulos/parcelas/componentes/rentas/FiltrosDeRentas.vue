<script setup lang="ts">
import { computed } from 'vue';
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  OPCIONES_DE_ESTADO_DE_CUOTA,
  OPCIONES_DE_LADO_DE_RENTA,
  type FiltrosDeRentas,
} from '../../composables/rentas/edicion-de-rentas';

/** Lo que acota la lista de rentas: estado, lado, localidad y «solo vencidas». */
const props = defineProps<{ localidades: { id: string; nombre: string }[]; hayFiltros: boolean }>();
const emit = defineEmits<{ limpiar: [] }>();
const filtros = defineModel<FiltrosDeRentas>({ required: true });

const opcionesDeLocalidad = computed(() => [
  { valor: null, texto: 'Todas las localidades' },
  ...props.localidades.map(({ id, nombre }) => ({ valor: id, texto: nombre })),
]);
</script>

<template>
  <div class="mb-4 space-y-3" role="search" aria-label="Filtrar rentas">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <CampoSelector
        v-model="filtros.estado"
        etiqueta="Estado"
        :opciones="OPCIONES_DE_ESTADO_DE_CUOTA"
        :deshabilitado="filtros.soloVencidas"
      />
      <CampoSelector v-model="filtros.lado" etiqueta="Contratos" :opciones="OPCIONES_DE_LADO_DE_RENTA" />
      <CampoSelector v-model="filtros.localidadId" etiqueta="Localidad" :opciones="opcionesDeLocalidad" />
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <CampoInterruptor
        v-model="filtros.soloVencidas"
        etiqueta="Solo las vencidas"
        descripcion="Pendientes cuya fecha ya pasó"
        class="max-w-xs"
      />
      <BotonBase v-if="hayFiltros" variante="fantasma" pequeno :icono="X" @click="emit('limpiar')">
        Quitar filtros
      </BotonBase>
    </div>
  </div>
</template>
