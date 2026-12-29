<script setup lang="ts">
import { Ban, CalendarClock, FilePlus2, Pencil, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { seEsperaLaNota } from '../../composables/devoluciones-de-venta/devolucion-certificada';
import { seEsperaALaSat } from '../../composables/factura-electronica/anulacion-certificada';
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';
import AccionesDeLaVenta from '../ventas/AccionesDeLaVenta.vue';

/** Lo que se puede hacer con una venta con factura electrónica; cada cosa solo si el servidor la ofrece. */
defineProps<{
  ventaId: string;
  factura: FacturaElectronica;
  porEntregar: boolean;
  conRecibos: boolean;
  emitiendo: boolean;
  devolver: string | null;
}>();
defineEmits<{ actualizar: []; corregir: []; emitirHoy: []; sustituir: []; anular: [] }>();
const SIN_TERMINAR = ['certificando', 'requiere_atencion'];
const esperandoRespuesta = (factura: FacturaElectronica) =>
  SIN_TERMINAR.includes(factura.estado) || seEsperaALaSat(factura) || seEsperaLaNota(factura);
</script>

<template>
  <div class="flex flex-wrap gap-2 print:hidden">
    <BotonBase v-if="esperandoRespuesta(factura)" :icono="RefreshCw" @click="$emit('actualizar')">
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
    <BotonBase
      v-if="factura.acciones.sustituir"
      v-permiso="'cuentas-por-cobrar.ventas.corregir-factura'"
      :icono="FilePlus2"
      :cargando="emitiendo"
      @click="$emit('sustituir')"
    >
      Emitir la factura que la sustituye
    </BotonBase>
    <AccionesDeLaVenta :venta-id="ventaId" :por-entregar="porEntregar" :con-recibos="conRecibos" :devolver="devolver" />
    <BotonBase
      v-if="factura.acciones.anular"
      v-permiso="'cuentas-por-cobrar.ventas.anular'"
      variante="peligro"
      :icono="Ban"
      @click="$emit('anular')"
    >
      {{ factura.anulacion?.estado === 'por_completar' ? 'Terminar la anulación' : 'Anular' }}
    </BotonBase>
  </div>
</template>
