<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import { controlaExistencias } from '../../composables/control-de-existencias';
import type { EdicionDeProducto } from '../../composables/productos/edicion-de-producto';
import { puedeVenderSinBodega } from '../../composables/productos/opciones-de-producto';

/** Cómo se cobra el producto (precio fijo o pactado) y si sale de la bodega. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeProducto>({ required: true });
const sesion = usarSesion();

// Sin Inventarios no hay bodega que saltarse; sin el permiso solo se ve la casilla ya marcada.
const conCasillaDeBodega = computed(
  () =>
    edicion.value.tipo === 'bien_sin_existencia' &&
    controlaExistencias(sesion) &&
    (puedeVenderSinBodega(sesion) || edicion.value.fueraDeBodega),
);
</script>

<template>
  <CampoInterruptor
    v-if="edicion.tipo !== 'combo'"
    v-model="edicion.precioAlVender"
    etiqueta="El precio se pacta en cada venta"
    descripcion="Para lo que se vende a distinto precio cada vez, como un animal o un trabajo a la medida."
  />
  <CampoNumero
    v-model="edicion.precio"
    :etiqueta="edicion.precioAlVender ? 'Menor precio sin autorización (Q)' : 'Precio de venta (con IVA si aplica)'"
    :ayuda="
      edicion.precioAlVender
        ? 'Por cada unidad que vende. Más barato, un encargado lo autoriza. Vacío: se autoriza cada venta de quien no puede dar descuentos.'
        : undefined
    "
    paso="any"
    modo-de-entrada="decimal"
    :requerido="!edicion.precioAlVender"
    :error="errores.precio"
  />
  <CampoInterruptor
    v-if="conCasillaDeBodega"
    v-model="edicion.fueraDeBodega"
    etiqueta="No pasa por bodega"
    descripcion="Se vende sin descontar existencia. Úselo solo para lo que no se cuenta en la bodega, como animales en pie. Sale en el reporte “Ventas de bienes sin descarga”."
  />
  <p v-if="errores.fueraDeBodega" class="text-sm text-red-700" role="alert">{{ errores.fueraDeBodega }}</p>
</template>
