<script setup lang="ts">
import { PackageCheck, Unlink } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { cantidad } from '../../composables/ordenes/detalles-de-orden';
import { nombreDeDocumento } from '../../composables/facturas/textos-del-cotejo';
import type { FacturaLigada } from '../../servicios/facturas.api';

defineProps<{ facturas: FacturaLigada[]; sePuedeDesligar: boolean }>();
defineEmits<{ desligar: [factura: FacturaLigada]; ligarEnBodega: [factura: FacturaLigada] }>();
</script>

<template>
  <ul class="divide-y divide-tierra-100 text-sm dark:divide-tierra-700">
    <li v-for="factura in facturas" :key="factura.ligaId" class="py-2">
      <p class="font-medium">{{ nombreDeDocumento(factura) }} · {{ formatearFecha(factura.fecha) }}</p>
      <ul>
        <li v-for="parte in factura.partes" :key="parte.lineaDeOrdenId">
          {{ parte.descripcion
          }}<template v-if="Number(parte.cantidad) > 0"> · {{ cantidad(parte.cantidad) }}</template>
          <template v-if="parte.total"> · {{ formatearMonto(parte.total) }}</template>
        </li>
      </ul>
      <BotonBase
        v-if="sePuedeDesligar && factura.porLigarEnBodega"
        variante="secundario"
        pequeno
        :icono="PackageCheck"
        @click="$emit('ligarEnBodega', factura)"
      >
        Ligar en bodega lo que llegó
      </BotonBase>
      <BotonBase v-if="sePuedeDesligar" variante="fantasma" pequeno :icono="Unlink" @click="$emit('desligar', factura)">
        Desligar de la orden
      </BotonBase>
    </li>
  </ul>
</template>
