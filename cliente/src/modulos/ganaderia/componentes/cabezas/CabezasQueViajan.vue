<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import type { EdicionDeCabezasQueViajan } from '../../composables/traslados/traslado-de-cabezas';
import type { SaldoDeCategoria } from '../../servicios/lotes.api';

/** El lote por cabezas viaja completo o en parte; el lote que las recibe se elige después de la finca de destino. */
defineProps<{ saldos: SaldoDeCategoria[] }>();
const edicion = defineModel<EdicionDeCabezasQueViajan>({ required: true });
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
    </template>
  </div>
</template>
