<script setup lang="ts">
import { reactive } from 'vue';
import { ShoppingCart } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeSalidas from '../componentes/salidas/FiltrosDeSalidas.vue';
import { detallesDeCompra, textoDelEstado, tituloDeCompra } from '../composables/salidas/detalles-de-salidas';
import { usarCompras } from '../composables/salidas/usar-compras';
import { VENTANAS_GANADERIA } from '../textos';

/** Las compras de ganado, de la más reciente a la más antigua; cada tarjeta lleva a su ficha. */
const l = usarCompras();
const filtro = reactive(l.filtro);
const ventana = VENTANAS_GANADERIA.compras;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-permiso="'ganaderia.compras.crear'"
        :icono="ShoppingCart"
        @click="$router.push({ name: 'ganaderia.compras.nueva' })"
      >
        Registrar una compra
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeSalidas v-model="filtro" :fincas="l.fincas.value" :rango-al-reves="l.rangoAlReves.value" />

    <p v-if="l.cargando.value && !l.registros.value.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!l.registros.value.length"
      :icono="ShoppingCart"
      titulo="No hay compras con estos filtros"
      descripcion="Cuando compre ganado, regístrelo aquí: cada animal queda en el hato con su arete y la compra se liga a la factura del vendedor."
    >
      <BotonBase
        v-permiso="'ganaderia.compras.crear'"
        :icono="ShoppingCart"
        @click="$router.push({ name: 'ganaderia.compras.nueva' })"
      >
        Registrar una compra
      </BotonBase>
    </EstadoVacio>
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="compra in l.registros.value" :key="compra.id">
        <TarjetaDeRegistro
          :titulo="tituloDeCompra(compra)"
          :detalles="detallesDeCompra(compra, l.mostrarPeso, l.nombreDeFinca(compra.localidadId))"
          permiso="ganaderia.compras.editar"
          :insignia="textoDelEstado(compra.estado)"
          :destino="{ name: 'ganaderia.compras.ficha', params: { compraId: compra.id } }"
          sin-editar
        />
      </li>
    </ul>
  </div>
</template>
