<script setup lang="ts">
import type {
  usarBajaSinFactura,
  usarDevolucionSinFactura,
} from '../../composables/por-facturar/usar-cierre-de-la-entrada';
import type { usarMotivoDeLaFicha } from '../../composables/por-facturar/usar-motivo-de-la-ficha';
import type { usarPrecioDeLaEntrada } from '../../composables/por-facturar/usar-precio-de-la-entrada';
import type { SalidaSinFactura } from '../../servicios/por-facturar.api';
import VentanaDeMotivo from '../compartido/VentanaDeMotivo.vue';
import VentanaDeBaja from './VentanaDeBaja.vue';
import VentanaDeDevolucionSinFactura from './VentanaDeDevolucionSinFactura.vue';
import VentanaDePrecio from './VentanaDePrecio.vue';
import VentanaSinFactura from './VentanaSinFactura.vue';

/** Las ventanas de la ficha; cada una con el estado de su composable. */
const props = defineProps<{
  motivo: ReturnType<typeof usarMotivoDeLaFicha>;
  precio: ReturnType<typeof usarPrecioDeLaEntrada>;
  devolucion: ReturnType<typeof usarDevolucionSinFactura>;
  baja: ReturnType<typeof usarBajaSinFactura>;
  salida: SalidaSinFactura | null;
}>();
const emit = defineEmits<{ cerrarSalida: [] }>();
// Cada composable entrega sus refs y no cambia mientras la ficha está abierta.
const { edicion: edicionDeMotivo, peticion, enviando: enviandoMotivo, errores: erroresDeMotivo } = props.motivo;
const {
  edicion: edicionDePrecio,
  abierta: precioAbierto,
  errores: erroresDePrecio,
  enviando: enviandoPrecio,
} = props.precio;
const {
  edicion: edicionDeDevolucion,
  abierta: devolucionAbierta,
  errores: erroresDeDevolucion,
  enviando: enviandoDevolucion,
} = props.devolucion;
const { edicion: edicionDeBaja, abierta: bajaAbierta, errores: erroresDeBaja, enviando: enviandoBaja } = props.baja;
</script>

<template>
  <VentanaDeMotivo
    v-model="edicionDeMotivo"
    :titulo="peticion.titulo"
    :resumen="peticion.resumen"
    :texto-del-boton="peticion.textoDelBoton"
    :enviando="enviandoMotivo"
    :errores="erroresDeMotivo"
    @cerrar="edicionDeMotivo.abierta = false"
    @guardar="props.motivo.guardar"
  />
  <VentanaDePrecio
    v-model="edicionDePrecio"
    :abierta="precioAbierto"
    :errores="erroresDePrecio"
    :enviando="enviandoPrecio"
    @cerrar="precioAbierto = false"
    @guardar="props.precio.guardar"
  />
  <VentanaDeDevolucionSinFactura
    v-model="edicionDeDevolucion"
    :abierta="devolucionAbierta"
    :errores="erroresDeDevolucion"
    :enviando="enviandoDevolucion"
    @cerrar="devolucionAbierta = false"
    @guardar="props.devolucion.guardar"
  />
  <VentanaDeBaja
    v-model="edicionDeBaja"
    :abierta="bajaAbierta"
    :errores="erroresDeBaja"
    :enviando="enviandoBaja"
    @cerrar="bajaAbierta = false"
    @guardar="props.baja.guardar"
  />
  <VentanaSinFactura :salida="salida" @cerrar="emit('cerrarSalida')" />
</template>
