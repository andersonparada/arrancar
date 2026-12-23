<script setup lang="ts">
import { Inbox, SearchX } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import type { FiltrosEscritos } from '../../composables/bandeja/lineas-de-bandeja';
import type { usarBandeja } from '../../composables/bandeja/usar-bandeja';
import type { LineaDeBandeja } from '../../servicios/bandeja.api';
import BarraDeSeleccion from './BarraDeSeleccion.vue';
import FiltrosDeBandeja from './FiltrosDeBandeja.vue';
import GrupoDeDocumento from './GrupoDeDocumento.vue';

/** Lo pendiente de capitalizar: filtros, líneas por documento y la barra con lo elegido. */
defineProps<{ bandeja: ReturnType<typeof usarBandeja> }>();
const filtros = defineModel<FiltrosEscritos>('filtros', { required: true });
const texto = defineModel<string>('texto', { required: true });
const emit = defineEmits<{ descartar: [linea: LineaDeBandeja]; capitalizar: [lineas: LineaDeBandeja[]] }>();
</script>

<template>
  <FiltrosDeBandeja v-model="filtros" v-model:texto="texto" />

  <p v-if="bandeja.cargando && !bandeja.datos.lineas.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!bandeja.grupos.length"
    :icono="bandeja.hayFiltros ? SearchX : Inbox"
    :titulo="bandeja.hayFiltros ? 'Ninguna línea coincide con lo que buscó' : 'No hay líneas por capitalizar'"
    :descripcion="
      bandeja.hayFiltros
        ? 'Quite o cambie los filtros para ver las demás.'
        : 'Las compras marcadas como activo fijo en el libro de compras aparecen aquí hasta que las capitalice o las descarte.'
    "
  />
  <div v-else class="space-y-4">
    <GrupoDeDocumento
      v-for="grupo in bandeja.grupos"
      :key="grupo.documentoId"
      :grupo="grupo"
      :seleccion="bandeja.seleccion"
      @alternar="bandeja.alternar"
      @alternar-documento="bandeja.alternarDocumento(grupo)"
      @descartar="(linea) => emit('descartar', linea)"
    />
    <BarraDeSeleccion
      :cantidad="bandeja.elegidas.length"
      :total="bandeja.totalElegido"
      :visibles="bandeja.elegibles.length"
      @capitalizar="emit('capitalizar', bandeja.elegidas)"
      @quitar="bandeja.limpiar"
      @todas="bandeja.elegirTodas"
    />
  </div>
</template>
