<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FacturasDeOtroMes from '../componentes/libro/FacturasDeOtroMes.vue';
import ResumenDelCuadre from '../componentes/cuadre/ResumenDelCuadre.vue';
import SeccionesDelCuadre from '../componentes/cuadre/SeccionesDelCuadre.vue';
import { opcionesDePeriodoDelCuadre } from '../composables/cuadre/detalles-del-cuadre';
import { usarCuadre } from '../composables/cuadre/usar-cuadre';
import { VENTANA_DEL_CUADRE as ventana } from '../textos-del-cuadre';

const { periodo, cuadre, cargando, fallo } = usarCuadre();
const periodos = computed(() => opcionesDePeriodoDelCuadre(new Date(), periodo.value));
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <div class="mb-4 max-w-xs">
      <CampoSelector v-model="periodo" etiqueta="Período" :opciones="periodos" />
    </div>

    <p v-if="cargando && !cuadre" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="fallo" class="text-sm text-red-700 dark:text-red-400" role="alert">
      No se pudo cargar el cuadre de este mes.
    </p>
    <div v-else-if="cuadre" :class="{ 'opacity-60': cargando }" :aria-busy="cargando">
      <ResumenDelCuadre :cuadre="cuadre" />
      <FacturasDeOtroMes :lineas="cuadre.deOtroMes" />
      <SeccionesDelCuadre v-if="cuadre.hayCarga" :cuadre="cuadre" />
    </div>
  </div>
</template>
