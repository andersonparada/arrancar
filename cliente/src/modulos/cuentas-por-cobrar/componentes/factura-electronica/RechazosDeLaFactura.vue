<script setup lang="ts">
import { Check, CircleSlash } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { RESUMEN_DEL_DESCARTE_DE_DEVOLUCION } from '../../composables/factura-electronica/descartes';
import { usarRechazos } from '../../composables/factura-electronica/usar-rechazos';
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';
import VentanaDeDescarte from './VentanaDeDescarte.vue';

/** Lo que se hace cuando rechazaron la anulación o la nota de una devolución. */
const props = defineProps<{ ventaId: string; factura: FacturaElectronica; alCambiar: () => Promise<void> }>();
const { descarte, ocupado, entender } = usarRechazos(props.ventaId, () => props.alCambiar());
</script>

<template>
  <div v-if="factura.anulacion?.porEntender || factura.devolucion?.descartable" class="flex flex-wrap gap-2">
    <BotonBase
      v-if="factura.anulacion?.porEntender"
      v-permiso="'cuentas-por-cobrar.ventas.anular'"
      variante="secundario"
      :icono="Check"
      :cargando="ocupado"
      @click="entender"
    >
      Entendido
    </BotonBase>
    <BotonBase
      v-if="factura.devolucion?.descartable"
      v-permiso="'cuentas-por-cobrar.ventas.devolver'"
      variante="secundario"
      :icono="CircleSlash"
      @click="descarte.abrir"
    >
      No la voy a repetir
    </BotonBase>
    <VentanaDeDescarte
      v-model="descarte.edicion.value"
      :abierta="descarte.abierta.value"
      :resumen="RESUMEN_DEL_DESCARTE_DE_DEVOLUCION"
      pregunta-por-bodega
      :enviando="descarte.enviando.value"
      :errores="descarte.faltas.value"
      @cerrar="descarte.abierta.value = false"
      @guardar="descarte.guardar"
    />
  </div>
</template>
