<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import { lotesPorCabezas, opcionesDeLotesPorCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import type { EdicionDeCabezasQueViajan } from '../../composables/traslados/traslado-de-cabezas';
import type { LoteEnLista, SaldoDeCategoria } from '../../servicios/lotes.api';

/** El lote por cabezas viaja completo o en parte, a un lote de la finca de destino. */
const props = defineProps<{
  saldos: SaldoDeCategoria[];
  lotes: LoteEnLista[];
  especie: string;
  localidadDeDestinoId: string | null;
}>();
const edicion = defineModel<EdicionDeCabezasQueViajan>({ required: true });

const destinos = computed(() =>
  opcionesDeLotesPorCabezas(
    lotesPorCabezas(props.lotes).filter(
      (l) => l.localidadId === props.localidadDeDestinoId && l.especie === props.especie,
    ),
  ),
);
</script>

<template>
  <div class="space-y-3">
    <CampoInterruptor v-model="edicion.parte" etiqueta="Llevar solo una parte del lote" />
    <template v-if="edicion.parte">
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <CampoTexto
          v-for="s in saldos"
          :key="s.categoria"
          :model-value="edicion.partes[s.categoria] ?? ''"
          :etiqueta="`${nombreDeCategoria(s.categoria)} (hay ${s.cabezas})`"
          modo-de-entrada="numeric"
          autocompletar="off"
          @update:model-value="edicion.partes[s.categoria] = String($event ?? '')"
        />
      </div>
      <CampoSelector
        v-model="edicion.loteDeDestinoId"
        etiqueta="Lote que las recibe"
        :opciones="destinos"
        ayuda="Lotes por cabezas del mismo dueño en la finca de destino: elija primero la finca, más abajo."
        requerido
      />
    </template>
  </div>
</template>
