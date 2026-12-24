<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarCiclosDelFiltro } from '../../composables/reportes/usar-ciclos-del-filtro';

/** Opcional: deja el reporte en un solo ciclo. Elegirlo vuelve a armarlo. */
const cicloId = defineModel<string | null>({ required: true });
const emit = defineEmits<{ elegir: [] }>();
const { opciones } = usarCiclosDelFiltro();

function elegir(valor: string | null | undefined): void {
  cicloId.value = valor ?? null;
  emit('elegir');
}
</script>

<template>
  <TarjetaBase class="print:hidden">
    <CampoSelector :model-value="cicloId" etiqueta="Ciclo" :opciones="opciones" @update:model-value="elegir" />
  </TarjetaBase>
</template>
