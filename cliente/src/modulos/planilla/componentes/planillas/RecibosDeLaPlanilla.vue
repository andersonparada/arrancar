<script setup lang="ts">
import { computed, ref } from 'vue';
import { FileText, FileX, Printer, SearchX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { buscarRecibos } from '../../composables/planillas/recibos-de-la-planilla';
import type { EstadoDePlanilla, LineaDeRecibo, Recibo } from '../../servicios/planillas.api';
import type { Novedad } from '../../servicios/novedades.api';
import ReciboDePlanilla from './ReciboDePlanilla.vue';

/** Los recibos de la planilla, con buscador por nombre; cada uno se abre para ver y, si procede, ajustar sus líneas. */
const props = defineProps<{
  recibos: Recibo[];
  estado: EstadoDePlanilla;
  puedeAjustar: boolean;
  /** En un finiquito calculado: cada recibo y la lista ofrecen las constancias de liquidación. */
  puedeConstancia?: boolean;
  /** Con la planilla aprobada o pagada: imprimir los recibos para firmarlos al pagar. */
  puedeImprimirRecibos?: boolean;
  imprimiendo?: boolean;
  /** La explicación de las líneas que la necesitan, por id de línea. */
  detalles?: Record<string, string>;
  /** El nombre del botón de la constancia de cada recibo, por id de recibo. */
  etiquetas?: Record<string, string>;
  /** En una planilla de vacaciones las constancias son de vacaciones y no hay novedades que capturar. */
  deVacaciones?: boolean;
  /** Las faltas sin justificar del período, por persona. */
  faltas?: Record<string, Novedad[]>;
  /** En una de Bono 14 no hay días ni novedades. */
  dePrestacion?: boolean;
}>();
const emit = defineEmits<{
  ajustar: [recibo: Recibo, linea: LineaDeRecibo];
  constancia: [recibo?: Recibo];
  imprimirRecibos: [];
  justificar: [falta: Novedad, nombre: string];
}>();

const descripcionDeVacio = computed(() => {
  if (props.estado !== 'borrador') return 'Ninguna persona tuvo algo que pagar en el período.';
  if (props.dePrestacion) return 'Use «Calcular», o prepárela desde «Bono 14».';
  return props.deVacaciones
    ? 'Registre las vacaciones desde la ficha de cada persona y use «Calcular» para armar los recibos.'
    : 'Registre las novedades del período y use «Calcular» para armar los recibos.';
});
const texto = ref('');
const visibles = computed(() => buscarRecibos(props.recibos, texto.value));
</script>

<template>
  <EstadoVacio
    v-if="!recibos.length"
    :icono="FileX"
    :titulo="estado === 'borrador' ? 'Todavía no hay recibos' : 'Esta planilla no tiene recibos'"
    :descripcion="descripcionDeVacio"
  />
  <div v-else class="space-y-3">
    <div class="flex flex-wrap items-end gap-3">
      <CampoTexto v-model="texto" class="min-w-0 flex-1" etiqueta="Buscar persona" tipo="search" placeholder="Nombre" />
      <BotonBase
        v-if="puedeImprimirRecibos"
        variante="secundario"
        :icono="Printer"
        :deshabilitado="imprimiendo"
        @click="emit('imprimirRecibos')"
      >
        Imprimir recibos
      </BotonBase>
      <BotonBase
        v-if="puedeConstancia"
        variante="secundario"
        :icono="FileText"
        :deshabilitado="imprimiendo"
        @click="emit('constancia')"
      >
        Constancias de todos
      </BotonBase>
    </div>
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
          :sin-dias="dePrestacion"
          :puede-constancia="puedeConstancia"
          :imprimiendo="imprimiendo"
          :detalles="detalles"
          :etiqueta-de-constancia="etiquetas?.[recibo.id]"
          :faltas="faltas?.[recibo.trabajadorId]"
          @justificar="(falta) => emit('justificar', falta, recibo.nombreDelTrabajador)"
          @ajustar="(linea) => emit('ajustar', recibo, linea)"
          @constancia="emit('constancia', recibo)"
        />
      </li>
    </ul>
  </div>
</template>
