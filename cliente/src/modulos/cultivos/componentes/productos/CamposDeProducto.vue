<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  AYUDA_DE_PAPEL,
  OPCIONES_DE_PAPEL,
  type RenglonDeProducto,
} from '../../composables/productos/edicion-de-productos';
import type { OpcionDeProducto } from '../../composables/productos/opciones-de-productos';
import type { PapelDeProducto } from '../../servicios/productos-de-cultivo.api';

/** Los campos de un producto del cultivo; en el celular van en una columna y en pantalla ancha, en dos. */
defineProps<{
  posicion: number;
  errores: Record<string, string>;
  articulos: OpcionDeProducto[];
  destinos: OpcionDeProducto[];
}>();
const emit = defineEmits<{ quitar: []; papel: [papel: PapelDeProducto] }>();
const renglon = defineModel<RenglonDeProducto>({ required: true });
</script>

<template>
  <fieldset class="space-y-4 rounded-2xl p-4 ring-1 ring-tierra-200 dark:ring-tierra-700">
    <legend class="px-1 text-sm font-semibold">Producto {{ posicion + 1 }}</legend>
    <CampoSelector
      v-model="renglon.articuloId"
      etiqueta="Artículo de Inventarios"
      :opciones="articulos"
      requerido
      texto-vacio="Elija el artículo"
      ayuda="Solo salen los artículos activos de tipo «Producto terminado». Si no ve el suyo, cambie su tipo en Inventarios."
      :error="errores.articuloId"
    />
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        :model-value="renglon.papel"
        etiqueta="Papel"
        :opciones="opcionesDeLista(OPCIONES_DE_PAPEL, false)"
        requerido
        :error="errores.papel"
        @update:model-value="(papel) => papel && emit('papel', papel)"
      />
      <CampoSelector v-model="renglon.destinoId" etiqueta="Destino" :opciones="destinos" :error="errores.destinoId" />
    </div>
    <p class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">{{ AYUDA_DE_PAPEL[renglon.papel] }}</p>
    <div class="grid gap-4 sm:grid-cols-3">
      <CampoTexto
        v-model="renglon.precioDeReferencia"
        etiqueta="Precio de referencia"
        ayuda="Precio en finca (lo que paga el comprador en la finca), no de mayorista."
        tipo="number"
        paso="any"
        :error="errores.precioDeReferencia"
      />
      <CampoTexto
        v-model="renglon.costosDeVentaEstimados"
        etiqueta="Costos de venta (%)"
        tipo="number"
        paso="any"
        :error="errores.costosDeVentaEstimados"
      />
      <CampoTexto
        v-model="renglon.mermaNormalPct"
        etiqueta="Merma normal (%)"
        tipo="number"
        paso="any"
        ayuda="Se descuenta al cosechar."
        :error="errores.mermaNormalPct"
      />
    </div>
    <CampoInterruptor
      v-model="renglon.cuentaEnProduccion"
      etiqueta="Cuenta en la producción"
      :descripcion="
        renglon.papel === 'subproducto'
          ? 'Un subproducto no cuenta: su valor se resta del costo.'
          : 'Se suma a lo producido para repartir el costo.'
      "
      :deshabilitado="renglon.papel === 'subproducto'"
    />
    <div class="flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar')">Quitar este producto</BotonBase>
    </div>
  </fieldset>
</template>
