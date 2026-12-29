<script setup lang="ts">
import { Ban, CalendarClock, Pencil, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';
import AccionesDeLaVenta from '../ventas/AccionesDeLaVenta.vue';

/** Lo que se puede hacer con una venta con factura electrónica; cada cosa solo si el servidor la ofrece. */
defineProps<{
  ventaId: string;
  factura: FacturaElectronica;
  porEntregar: boolean;
  conRecibos: boolean;
  emitiendo: boolean;
}>();
defineEmits<{ actualizar: []; corregir: []; emitirHoy: []; anular: [] }>();
const SIN_TERMINAR = ['certificando', 'requiere_atencion'];
</script>

<template>
  <div class="flex flex-wrap gap-2 print:hidden">
    <BotonBase v-if="SIN_TERMINAR.includes(factura.estado)" :icono="RefreshCw" @click="$emit('actualizar')">
      Actualizar
    </BotonBase>
    <BotonBase
      v-if="factura.acciones.corregir && !factura.acciones.emitirConFechaDeHoy"
      v-permiso="'cuentas-por-cobrar.ventas.corregir-factura'"
      :icono="Pencil"
      @click="$emit('corregir')"
    >
      Corregir la factura
    </BotonBase>
    <BotonBase
      v-if="factura.acciones.emitirConFechaDeHoy"
      v-permiso="'cuentas-por-cobrar.ventas.corregir-factura'"
      :icono="CalendarClock"
      :cargando="emitiendo"
      @click="$emit('emitirHoy')"
    >
      {{ factura.acciones.corregir ? 'Corregir y emitir con la fecha de hoy' : 'Emitir con la fecha de hoy' }}
    </BotonBase>
    <AccionesDeLaVenta :venta-id="ventaId" :por-entregar="porEntregar" :con-recibos="conRecibos" />
    <BotonBase
      v-if="factura.acciones.anular"
      v-permiso="'cuentas-por-cobrar.ventas.anular'"
      variante="peligro"
      :icono="Ban"
      @click="$emit('anular')"
    >
      Anular
    </BotonBase>
  </div>
</template>
