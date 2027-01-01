<script setup lang="ts">
import { Truck } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeEntrada from '../componentes/por-facturar/TarjetaDeEntrada.vue';
import { usarListaPorFacturar } from '../composables/por-facturar/usar-lista-por-facturar';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.meLlego;
const router = useRouter();
const { cargando, busqueda, soloPendientes, visibles, hay } = usarListaPorFacturar();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.lista" :descripcion="ventana.descripcionDeLaLista">
      <span v-permiso="'inventarios.entradas-por-facturar.crear'" class="contents">
        <BotonBase :icono="Truck" @click="router.push({ name: 'inventarios.por-facturar.anotar' })">
          {{ ventana.titulo }}
        </BotonBase>
      </span>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!hay"
      :icono="Truck"
      titulo="Todavía no se ha anotado nada"
      :descripcion="`Cuando llegue mercadería sin factura, anótela con «${ventana.titulo}».`"
    />
    <template v-else>
      <div class="mb-4 flex flex-wrap items-end gap-4">
        <CampoTexto
          v-model="busqueda"
          class="w-full sm:w-80"
          etiqueta="Buscar"
          tipo="search"
          placeholder="Proveedor, vale o producto"
        />
        <label class="flex min-h-11 items-center gap-2 text-sm">
          <input v-model="soloPendientes" type="checkbox" class="size-5" />
          Solo lo que sigue pendiente
        </label>
      </div>
      <EstadoVacio v-if="!visibles.length" :icono="Truck" titulo="Nada que mostrar con ese filtro" />
      <ul v-else class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <li v-for="fila in visibles" :key="fila.entrada.id">
          <TarjetaDeEntrada :entrada="fila.entrada" :senales="fila.senales" />
        </li>
      </ul>
    </template>
  </div>
</template>
