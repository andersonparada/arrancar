<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { SalidaSinFactura } from '../../servicios/por-facturar.api';

/** Qué documento registrar cuando el proveedor no va a dar factura. */
defineProps<{ salida: SalidaSinFactura | null }>();
const emit = defineEmits<{ cerrar: [] }>();
</script>

<template>
  <VentanaModal :abierta="!!salida" titulo="No me van a dar factura" enfocar-titulo @cerrar="emit('cerrar')">
    <div v-if="salida" class="space-y-3 text-sm">
      <p>
        Registre
        <strong>{{ salida.documento === 'factura_especial' ? 'una factura especial' : 'un recibo' }}</strong>
        donde registra las compras y después líguelo a esta entrada desde Por recibir.
      </p>
      <p v-for="aviso in salida.avisos" :key="aviso" role="note" class="rounded-lg bg-trigo-300/30 px-3 py-2">
        {{ aviso }}
      </p>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Entendido</BotonBase>
    </template>
  </VentanaModal>
</template>
