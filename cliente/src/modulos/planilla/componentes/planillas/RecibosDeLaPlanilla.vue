<script setup lang="ts">
import { computed, ref } from 'vue';
import { FileX, SearchX } from 'lucide-vue-next';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { buscarRecibos } from '../../composables/planillas/recibos-de-la-planilla';
import type { EstadoDePlanilla, LineaDeRecibo, Recibo } from '../../servicios/planillas.api';
import ReciboDePlanilla from './ReciboDePlanilla.vue';

/** Los recibos de la planilla, con buscador por nombre; cada uno se abre para ver y, si procede, ajustar sus líneas. */
const props = defineProps<{
  recibos: Recibo[];
  estado: EstadoDePlanilla;
  puedeAjustar: boolean;
  nombreDelConcepto: (conceptoId: string, codigo: string) => string;
}>();
const emit = defineEmits<{ ajustar: [recibo: Recibo, linea: LineaDeRecibo] }>();

const texto = ref('');
const visibles = computed(() => buscarRecibos(props.recibos, texto.value));
</script>

<template>
  <EstadoVacio
    v-if="!recibos.length"
    :icono="FileX"
    :titulo="estado === 'borrador' ? 'Todavía no hay recibos' : 'Esta planilla no tiene recibos'"
    :descripcion="
      estado === 'borrador'
        ? 'Registre las novedades del período y use «Calcular» para armar los recibos.'
        : 'Ninguna persona tuvo algo que pagar en el período.'
    "
  />
  <div v-else class="space-y-3">
    <CampoTexto v-model="texto" etiqueta="Buscar persona" tipo="search" placeholder="Nombre" />
    <EstadoVacio
      v-if="!visibles.length"
      :icono="SearchX"
      titulo="Ningún recibo coincide"
      descripcion="Pruebe con otro nombre."
    />
    <ul v-else class="space-y-2" aria-live="polite">
      <li v-for="recibo in visibles" :key="recibo.id">
        <ReciboDePlanilla
          :recibo="recibo"
          :puede-ajustar="puedeAjustar"
          :nombre-del-concepto="nombreDelConcepto"
          @ajustar="(linea) => emit('ajustar', recibo, linea)"
        />
      </li>
    </ul>
  </div>
</template>
