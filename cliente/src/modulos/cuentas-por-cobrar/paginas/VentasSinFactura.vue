<script setup lang="ts">
import { FileCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import VentaSinFacturaEnLista from '../componentes/factura-electronica/VentaSinFacturaEnLista.vue';
import { usarVentasSinFactura } from '../composables/ventas-sin-factura/usar-ventas-sin-factura';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.ventasSinFactura;
const { mes, ventas, cargando, fallo, cargar, resumen, confirmando, confirmar } = usarVentasSinFactura();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <CampoTexto v-model="mes" etiqueta="Mes" tipo="month" requerido class="max-w-xs" />
    <p v-if="cargando" role="status" class="text-sm">Cargando…</p>
    <div v-else-if="fallo" role="alert" class="space-y-2 text-sm">
      <p>No se pudieron leer las ventas. Revise que el mes ya haya terminado.</p>
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </div>
    <EstadoVacio
      v-else-if="!ventas.length"
      :icono="FileCheck"
      titulo="Nada que ajustar"
      descripcion="Todo lo entregado en ese mes tiene su factura."
    />
    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-2" role="status">
        <p class="text-sm">
          Por ajustar: <strong>{{ resumen.cuantas }}</strong> venta(s),
          <strong class="tabular-nums">{{ formatearMonto(resumen.total) }}</strong> (IVA
          <span class="tabular-nums">{{ formatearMonto(resumen.iva) }}</span
          >)
        </p>
        <BotonBase v-if="resumen.cuantas > 0" :cargando="confirmando" @click="confirmar">Confirmar el ajuste</BotonBase>
      </div>
      <ul class="grid gap-3 md:grid-cols-2">
        <li v-for="venta in ventas" :key="venta.ventaId"><VentaSinFacturaEnLista :venta="venta" /></li>
      </ul>
    </template>
  </div>
</template>
