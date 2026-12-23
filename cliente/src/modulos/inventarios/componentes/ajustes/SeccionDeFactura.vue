<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { lineasFacturables, lineasSinFactura, pendientes } from '../../composables/ajustes/factura-del-faltante';
import type { Ajuste } from '../../servicios/ajustes.api';

/** Las acciones en lote sobre la factura de los faltantes marcados. */
const props = defineProps<{ ajuste: Ajuste }>();
const emit = defineEmits<{ anotar: []; sinFactura: [] }>();
const facturables = computed(() => lineasFacturables(props.ajuste));
const admitidas = computed(() => lineasSinFactura(props.ajuste));
const faltan = computed(() => pendientes(facturables.value).length);
</script>

<template>
  <TarjetaBase v-if="facturables.length" class="print:hidden">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm" role="status">
        <strong>Factura de los faltantes:</strong>
        {{ faltan ? `${faltan} pendiente(s).` : 'todos respondidos.' }}
      </p>
      <div class="flex flex-wrap gap-2">
        <span v-permiso="'inventarios.ajustes.facturar'" class="contents">
          <BotonBase @click="emit('anotar')">Anotar factura</BotonBase>
        </span>
        <span v-if="admitidas.length" v-permiso="'inventarios.ajustes.aprobar'" class="contents">
          <BotonBase variante="secundario" @click="emit('sinFactura')">No se factura</BotonBase>
        </span>
      </div>
    </div>
  </TarjetaBase>
</template>
