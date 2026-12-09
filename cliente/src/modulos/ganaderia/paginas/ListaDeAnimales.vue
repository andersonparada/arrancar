<script setup lang="ts">
import { Beef, Plus, SearchX } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import ContadoresDelHato from '../componentes/animales/ContadoresDelHato.vue';
import FiltrosDelHato from '../componentes/animales/FiltrosDelHato.vue';
import TarjetaDeAnimal from '../componentes/animales/TarjetaDeAnimal.vue';
import { usarHato } from '../composables/animales/usar-hato';
import { VENTANAS_GANADERIA } from '../textos';

/**
 * La lista de animales. En Operación es el Hato (buscar y abrir fichas, sin Excel); en Administración es
 * Animales, con la importación del inventario inicial y la exportación a Excel.
 */
const props = defineProps<{ modo: 'hato' | 'administracion' }>();

const router = useRouter();
const hato = usarHato();
const { filtros, animales, cargando, catalogos, intercambio } = hato;
const ventana = props.modo === 'hato' ? VENTANAS_GANADERIA.hato : VENTANAS_GANADERIA.animales;
const PERMISOS_DE_EXCEL = { importar: 'ganaderia.animales.importar', exportar: 'ganaderia.animales.exportar' };
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        v-if="modo === 'administracion'"
        :permisos="PERMISOS_DE_EXCEL"
        nombre="animales"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase
        v-permiso="'ganaderia.animales.crear'"
        :icono="Plus"
        @click="router.push({ name: 'ganaderia.animales.nuevo' })"
      >
        {{ VENTANAS_GANADERIA.animales.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDelHato
      v-model="filtros"
      :fincas="catalogos.fincas.value"
      :potreros="catalogos.potreros.value"
      :especies="hato.especies.value"
      :categorias="hato.categorias.value"
      :hay-filtros="hato.conFiltros.value"
      @quitar="hato.quitarFiltros"
    />
    <ContadoresDelHato
      :cuentas="hato.porCategoria.value"
      :elegida="filtros.categoria"
      @elegir="filtros.categoria = $event"
    />

    <p v-if="animales.length" class="mb-3 text-sm text-tierra-600 dark:text-tierra-300" aria-live="polite">
      {{ hato.resumen.value }}
    </p>
    <p v-if="cargando && !animales.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!animales.length && hato.conFiltros.value"
      :icono="SearchX"
      titulo="Ningún animal coincide"
      descripcion="Pruebe con otro arete o nombre, o quite los filtros."
    >
      <BotonBase variante="secundario" @click="hato.quitarFiltros">Quitar filtros</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="!animales.length"
      :icono="Beef"
      titulo="Todavía no hay animales"
      descripcion="Registre el primero, o cargue el inventario inicial desde Administración, en Animales, con un archivo de Excel."
    />
    <ul v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <li v-for="animal in animales" :key="animal.id">
        <TarjetaDeAnimal :animal="animal" :con-especie="hato.especies.value.length > 1" />
      </li>
    </ul>
    <div v-if="hato.hayMas.value" class="mt-4 flex justify-center">
      <BotonBase variante="secundario" :cargando="cargando" @click="hato.verMas">Ver más</BotonBase>
    </div>

    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar animales"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
