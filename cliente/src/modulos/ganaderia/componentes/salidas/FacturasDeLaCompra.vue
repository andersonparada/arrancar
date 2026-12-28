<script setup lang="ts">
import { Link2, Unlink } from 'lucide-vue-next';
import { computed } from 'vue';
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
const conLibro = computed(() => sesion.moduloActivo('libro-de-compras'));
</script>

<template>
  <TarjetaBase>
    <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-semibold">{{ conLibro ? 'Facturas del Libro de compras' : 'Factura de la compra' }}</h2>
      <BotonBase
        v-if="!cerrado && conLibro"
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
    <div v-else-if="!lineas.length" class="space-y-2 text-sm text-tierra-600 dark:text-tierra-300">
      <p>
        Todavía no hay factura ligada. Pídala al vendedor{{ conLibro ? ' y líguela aquí' : '' }}. Si es una sociedad o
        está inscrito en la SAT, le toca darla. Si es una persona individual que no puede darla, pregunte a su contador
        si procede una factura especial:
      </p>
      <ul class="list-disc space-y-1 pl-5">
        <li><strong>Si su empresa es una sociedad,</strong> puede proceder, aunque compre seguido.</li>
        <li>
          <strong>Si usted compra como persona individual,</strong> no procede en compras habituales a otra persona
          individual, salvo que conste en ella que el vendedor se negó a facturar.
        </li>
      </ul>
      <p>El recibo y la carta de venta prueban la compra, pero no sustituyen la factura.</p>
      <p v-if="sesion.moduloActivo('contabilidad')">
        Registrar la compra aquí no la lleva a la contabilidad: lo hace la factura o, si no hay, el gasto con que la
        pagó.
      </p>
    </div>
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
