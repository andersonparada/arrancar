<script setup lang="ts">
import { computed } from 'vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { textoDeCantidad } from '../../composables/por-facturar/en-unidad-escrita';
import type { Senal } from '../../composables/por-facturar/senales';
import type { EntradaPorFacturar } from '../../servicios/por-facturar.api';
import SenalesDeLaEntrada from './SenalesDeLaEntrada.vue';

const props = defineProps<{ entrada: EntradaPorFacturar; senales: Senal[] }>();
const detalles = computed(() => {
  const articulos = [...props.entrada.renglones, ...props.entrada.sinPrecio].map(
    (r) => `${r.articuloNombre}: ${textoDeCantidad(r, { base: r.unidadBaseNombre, escrita: r.unidadEscritaSimbolo })}`,
  );
  return [
    { etiqueta: 'Llegó', valor: formatearFecha(props.entrada.fecha) },
    { etiqueta: 'Vale', valor: props.entrada.numeroDeVale ?? 'Sin vale' },
    { etiqueta: 'Productos', valor: articulos.join(', '), largo: true },
  ];
});
</script>

<template>
  <TarjetaDeRegistro
    :titulo="`${entrada.proveedorNombre} · n.º ${entrada.numero}`"
    :detalles="detalles"
    permiso="inventarios.entradas-por-facturar.crear"
    :destino="{ name: 'inventarios.por-facturar.ficha', params: { documentoId: entrada.id } }"
  >
    <template #destacado><SenalesDeLaEntrada :senales="senales" /></template>
  </TarjetaDeRegistro>
</template>
