<script setup lang="ts">
import { PackageCheck, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDelPedido } from '../composables/ventas/detalles-de-pedido';
import { usarPedidos } from '../composables/ventas/usar-pedidos';
import { VENTANAS_DE_PEDIDOS as textos } from '../textos-de-pedidos';

/** Los pedidos que faltan de entregar; tocar uno abre su entrega. */
const { datos: pedidos, cargando, fallo, cargar } = usarPedidos();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion" />
    <p v-if="cargando" role="status" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="RefreshCw"
      titulo="No se pudieron traer los pedidos"
      descripcion="Revise su conexión."
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="pedidos.length === 0"
      :icono="PackageCheck"
      titulo="No hay pedidos por entregar"
      descripcion="Para tomar un pedido, en el Mostrador toque Cobrar y marque «Es un pedido: se entrega después». Si no le aparece, lo registra quien tenga permiso de pedidos."
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="pedido in pedidos" :key="pedido.id">
        <TarjetaDeRegistro
          :titulo="`No. ${pedido.numeroImpreso ?? 's/n'} · ${pedido.nombreDelCliente}`"
          :detalles="detallesDelPedido(pedido)"
          permiso="cuentas-por-cobrar.ventas.crear"
          :destino="{ name: 'cuentas-por-cobrar.venta.entregar', params: { ventaId: pedido.id } }"
          solo-lectura
        />
      </li>
    </ul>
  </div>
</template>
