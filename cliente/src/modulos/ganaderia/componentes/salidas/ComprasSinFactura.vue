<script setup lang="ts">
import { Link2 } from 'lucide-vue-next';
import { computed, reactive } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { tituloDeCompra } from '../../composables/salidas/detalles-de-salidas';
import { cuantosAnimales } from '../../composables/salidas/edicion-de-numeros';
import { usarComprasSinFactura } from '../../composables/salidas/usar-compras-sin-factura';
import { ayudaDeComprasSinFactura } from '../../composables/salidas/usar-lineas-del-libro';
import VentanaDeLineasDelLibro from './VentanaDeLineasDelLibro.vue';

/** Pendientes: las compras de ganado sin factura ligada. Avisa en ámbar, nunca en rojo: puede estar asentada como gasto. */
const c = usarComprasSinFactura();
const lineas = reactive(c.lineas);
const sesion = usarSesion();
const ayuda = computed(() => ayudaDeComprasSinFactura(sesion.moduloActivo('cuentas-por-cobrar')));
const puedeLigar = computed(() => sesion.puede('libro-de-compras.documentos.ver'));
const enlace =
  'font-medium text-campo-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-campo-600 dark:text-campo-300';
</script>

<template>
  <TarjetaBase v-if="c.visible.value">
    <div class="mb-1 flex flex-wrap items-center gap-2">
      <h2 class="font-semibold">Compras de ganado sin factura ligada</h2>
      <InsigniaBase :tono="c.compras.value.length ? 'trigo' : 'campo'">{{ c.compras.value.length }}</InsigniaBase>
    </div>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ ayuda }}</p>
    <p v-if="!c.compras.value.length" class="mt-3 text-sm text-campo-800 dark:text-campo-300" role="status">
      Todas las compras tienen su factura ligada.
    </p>
    <ul v-else class="mt-2 divide-y divide-tierra-200 dark:divide-tierra-700">
      <li
        v-for="compra in c.compras.value"
        :key="compra.id"
        class="flex flex-wrap items-center justify-between gap-2 py-2.5"
      >
        <div class="min-w-0">
          <RouterLink :to="{ name: 'ganaderia.compras.ficha', params: { compraId: compra.id } }" :class="enlace">
            {{ tituloDeCompra(compra) }}
          </RouterLink>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">
            {{ compra.proveedor }} · {{ cuantosAnimales(compra.cabezas) }} · {{ formatearFecha(compra.fecha) }}
          </p>
        </div>
        <BotonBase
          v-if="puedeLigar"
          v-permiso="'ganaderia.compras.editar'"
          :icono="Link2"
          pequeno
          @click="c.ligarFactura(compra)"
        >
          Ligar factura
        </BotonBase>
      </li>
    </ul>
    <VentanaDeLineasDelLibro
      v-model="lineas.edicion"
      :disponibles="lineas.disponibles"
      :cargando="lineas.cargando"
      :puede-filtrar-por-vendedor="lineas.puedeFiltrarPorVendedor"
      :errores="lineas.errores"
      :enviando="lineas.enviando"
      @cerrar="lineas.edicion.abierta = false"
      @guardar="lineas.guardar"
    />
  </TarjetaBase>
</template>
