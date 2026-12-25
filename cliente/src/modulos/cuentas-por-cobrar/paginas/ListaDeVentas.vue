<script setup lang="ts">
import { Receipt, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import PaginacionDeLista from '../componentes/PaginacionDeLista.vue';
import FiltrosDeVentas from '../componentes/ventas/FiltrosDeVentas.vue';
import {
  detallesDeLaVenta,
  hayFiltrosDeVentas,
  marcaDeLaVenta,
  tituloDeLaVenta,
} from '../composables/ventas/lista-de-ventas';
import { usarListaDeVentas } from '../composables/ventas/usar-lista-de-ventas';
import { VENTANAS_CUENTAS_POR_COBRAR as textos } from '../textos';

/** Las ventas ya hechas: filtros y una tarjeta por venta que lleva a su ficha, donde se reimprime o se anula. */
const lista = usarListaDeVentas();
const fichaDe = (ventaId: string) => ({
  name: 'cuentas-por-cobrar.venta',
  params: { ventaId },
  query: { de: 'ventas' },
});
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="textos.ventas.titulo" :descripcion="textos.ventas.descripcion" />
    <FiltrosDeVentas v-model="lista.filtros" @quitar="lista.quitarFiltros" />

    <p v-if="lista.cargando.value && lista.ventas.value.length === 0" class="text-sm text-tierra-500" role="status">
      Cargando…
    </p>
    <EstadoVacio
      v-else-if="lista.fallo.value && lista.ventas.value.length === 0"
      :icono="RefreshCw"
      titulo="No se pudo traer la lista"
      descripcion="Revise su conexión e inténtelo de nuevo."
    >
      <BotonBase variante="secundario" @click="lista.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="lista.ventas.value.length === 0 && !hayFiltrosDeVentas(lista.filtros)"
      :icono="Receipt"
      titulo="Todavía no hay ventas"
      descripcion="Aquí aparecerá cada venta que se registre, para verla, reimprimirla o anularla."
    />
    <EstadoVacio
      v-else-if="lista.ventas.value.length === 0"
      :icono="Receipt"
      titulo="No hay ventas con estos filtros"
      descripcion="Quite los filtros o cambie las fechas."
    >
      <BotonBase variante="secundario" @click="lista.quitarFiltros">Quitar filtros</BotonBase>
    </EstadoVacio>
    <template v-else>
      <ul
        class="grid grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-3"
        :class="{ 'opacity-60': lista.cargando.value }"
        :aria-busy="lista.cargando.value"
      >
        <li v-for="venta in lista.ventas.value" :key="venta.id">
          <TarjetaDeRegistro
            :titulo="tituloDeLaVenta(venta)"
            :detalles="detallesDeLaVenta(venta)"
            permiso="cuentas-por-cobrar.ventas.ver"
            :insignia="marcaDeLaVenta(venta)"
            :class="{ 'opacity-80': venta.estado === 'anulada' }"
            :destino="fichaDe(venta.id)"
            solo-lectura
          />
        </li>
      </ul>
      <PaginacionDeLista
        v-model="lista.pagina.value"
        :paginas="lista.paginas.value"
        :limite="lista.limite"
        :total="lista.total.value"
      />
    </template>
  </div>
</template>
