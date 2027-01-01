<script setup lang="ts">
import { CloudOff } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import type { FacturaRegistrada } from '../../composables/venta-con-factura/despues-de-registrar';
import AvisosDelCobro from '../cobros/AvisosDelCobro.vue';
import CobrarAhora from './CobrarAhora.vue';

/**
 * Lo que va antes del formulario: la venta recién registrada (para quien no puede abrir su ficha), la carga y lo que no
 * se pudo leer, con cómo volver a intentarlo. Sin esto último parecería que falta configurar algo.
 */
defineProps<{ cargando: boolean; catalogo: boolean; bodega: boolean; registrada: FacturaRegistrada | null }>();
defineEmits<{ reintentarCatalogo: []; reintentarBodega: [] }>();
</script>

<template>
  <div v-if="registrada" class="space-y-3">
    <p
      role="status"
      class="rounded-xl bg-campo-100 p-4 text-sm font-medium text-campo-900 dark:bg-campo-900 dark:text-campo-100"
    >
      {{ registrada.titulo ?? 'Venta registrada' }} con la factura {{ registrada.documento }}. Puede escribir la
      siguiente.
    </p>
    <AvisosDelCobro :avisos="registrada.avisos" />
    <CobrarAhora v-if="registrada.cobrar" :ruta="registrada.cobrar" />
  </div>
  <p v-if="cargando" role="status" class="py-10 text-center">Cargando…</p>
  <EstadoVacio
    v-else-if="catalogo"
    :icono="CloudOff"
    titulo="No se pudo abrir la venta con factura"
    descripcion="Revise la conexión. Si sigue igual, pida a quien administra que revise que usted pueda ver cajas, productos y medios de pago."
  >
    <BotonBase @click="$emit('reintentarCatalogo')">Reintentar</BotonBase>
  </EstadoVacio>
  <div
    v-else-if="bodega"
    role="alert"
    class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-trigo-300/30 p-4 text-sm ring-1 ring-trigo-500/40 dark:bg-trigo-500/10"
  >
    <p>No se pudo leer la bodega de la caja: faltan la fecha de hoy, las existencias y los lotes.</p>
    <BotonBase variante="secundario" pequeno @click="$emit('reintentarBodega')">Reintentar</BotonBase>
  </div>
</template>
