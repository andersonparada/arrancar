<script setup lang="ts">
import { HandCoins, Plus, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeCobros from '../componentes/cobros/FiltrosDeCobros.vue';
import PaginacionDeCobros from '../componentes/cobros/PaginacionDeCobros.vue';
import { detallesDelCobro, marcaDelCobro, tituloDelCobro } from '../composables/cobros/lista-de-cobros';
import { usarCobros } from '../composables/cobros/usar-cobros';
import { VENTANAS_DE_COBROS } from '../textos-de-cobros';

/** Los cobros registrados: filtros y una tarjeta por cobro que lleva a su ficha. */
const lista = usarCobros();
const rutaDeNuevo = { name: 'cuentas-por-cobrar.cobros.nuevo' };
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="VENTANAS_DE_COBROS.titulo" :descripcion="VENTANAS_DE_COBROS.descripcionDeLaLista">
      <BotonBase v-if="lista.puedeCobrar.value" :icono="Plus" @click="$router.push(rutaDeNuevo)">
        {{ VENTANAS_DE_COBROS.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeCobros v-model="lista.filtros" :clientes="lista.clientes.clientes.value" @quitar="lista.quitarFiltros" />

    <p v-if="lista.cargando.value && lista.cobros.value.length === 0" class="text-sm text-tierra-500" role="status">
      Cargando…
    </p>
    <EstadoVacio
      v-else-if="lista.fallo.value && lista.cobros.value.length === 0"
      :icono="RefreshCw"
      titulo="No se pudo traer la lista"
      descripcion="Revise su conexión e inténtelo de nuevo."
    >
      <BotonBase variante="secundario" @click="lista.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="lista.cobros.value.length === 0"
      :icono="HandCoins"
      titulo="No hay cobros con estos filtros"
      descripcion="Un cobro registra el dinero que entregó un cliente y las facturas que cubrió. Quite los filtros o registre uno nuevo."
    >
      <div class="flex flex-wrap justify-center gap-2">
        <BotonBase variante="secundario" @click="lista.quitarFiltros">Quitar filtros</BotonBase>
        <BotonBase v-if="lista.puedeCobrar.value" :icono="Plus" @click="$router.push(rutaDeNuevo)">
          {{ VENTANAS_DE_COBROS.nuevo }}
        </BotonBase>
      </div>
    </EstadoVacio>
    <template v-else>
      <ul
        class="grid grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-3"
        :class="{ 'opacity-60': lista.cargando.value }"
        :aria-busy="lista.cargando.value"
      >
        <li v-for="cobro in lista.cobros.value" :key="cobro.id">
          <TarjetaDeRegistro
            :titulo="tituloDelCobro(cobro)"
            :detalles="detallesDelCobro(cobro)"
            permiso="cuentas-por-cobrar.cobros.ver"
            :insignia="marcaDelCobro(cobro)"
            :class="{ 'opacity-80': cobro.estado !== 'vigente' }"
            :destino="{ name: 'cuentas-por-cobrar.cobros.ficha', params: { id: cobro.id } }"
            solo-lectura
          />
        </li>
      </ul>
      <PaginacionDeCobros
        v-model="lista.pagina.value"
        :paginas="lista.paginas.value"
        :limite="lista.limite"
        :total="lista.total.value"
      />
    </template>
  </div>
</template>
