<script setup lang="ts">
import { Link2, Unlink } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { LineaDeCompra } from '../../servicios/compras.api';

/**
 * Las facturas del Libro de compras que respaldan la compra: se ligan después de registrarla (la factura puede llegar
 * días más tarde) y se pueden quitar. Sin ninguna, dice por qué conviene ligarla.
 */
defineProps<{ lineas: LineaDeCompra[]; cerrado: boolean }>();
const emit = defineEmits<{ ligar: []; quitar: [linea: LineaDeCompra] }>();
const sesion = usarSesion();
</script>

<template>
  <TarjetaBase>
    <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-semibold">Facturas del Libro de compras</h2>
      <BotonBase
        v-if="!cerrado"
        v-permiso="'ganaderia.compras.editar'"
        variante="secundario"
        pequeno
        :icono="Link2"
        @click="emit('ligar')"
      >
        Ligar una factura
      </BotonBase>
    </div>
    <p v-if="!lineas.length && cerrado" class="text-sm text-tierra-600 dark:text-tierra-300">
      La compra se anuló sin factura ligada.
    </p>
    <p v-else-if="!lineas.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Todavía no hay factura ligada. Ligue la factura del vendedor (o la factura especial si él no es contribuyente)
      para que el costo del ganado salga del libro y no se pueda anular el documento por descuido.
    </p>
    <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="linea in lineas" :key="linea.id" class="flex items-center justify-between gap-2 py-2.5">
        <RouterLink
          v-if="sesion.puede('libro-de-compras.documentos.ver')"
          :to="{ name: 'libro-de-compras.documentos.ficha', params: { documentoId: linea.documentoDeCompraId } }"
          class="font-medium text-campo-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-campo-600 dark:text-campo-300"
        >
          Ver la factura en el Libro de compras
        </RouterLink>
        <span v-else class="font-medium">Factura del Libro de compras</span>
        <BotonBase
          v-if="!cerrado"
          v-permiso="'ganaderia.compras.editar'"
          variante="fantasma"
          pequeno
          :icono="Unlink"
          @click="emit('quitar', linea)"
        >
          Quitar
        </BotonBase>
      </li>
    </ul>
  </TarjetaBase>
</template>
