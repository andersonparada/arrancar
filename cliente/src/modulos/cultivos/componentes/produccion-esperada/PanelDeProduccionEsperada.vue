<script setup lang="ts">
import { Save, Undo2, Wheat } from 'lucide-vue-next';
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  ayudaDeFila,
  ayudaDeProduccionEsperada,
} from '../../composables/producciones-esperadas/edicion-de-produccion-esperada';
import type { usarProduccionesEsperadas } from '../../composables/producciones-esperadas/usar-producciones-esperadas';

/**
 * La producción esperada de los coproductos del ciclo (el frijol de la milpa, por ejemplo). Con ella el costo de cada
 * cosecha se reparte mejor entre el producto principal y sus coproductos. La del producto principal se anota en el ciclo.
 */
const props = defineProps<{ produccion: ReturnType<typeof usarProduccionesEsperadas>; editable: boolean }>();
const { filas, errores, intercambio } = props.produccion;
const sesion = usarSesion();
/** Un ciclo cerrado no se importa (el servidor lo rechaza): solo se exporta. */
const permisosDeIntercambio = computed(() => ({
  ...(props.editable ? { importar: 'cultivos.ciclos.importar' } : {}),
  exportar: 'cultivos.ciclos.exportar',
}));
const ayuda = computed(() =>
  ayudaDeProduccionEsperada(sesion.config('cultivos.cosechas.sin_produccion_esperada', 'avisar')),
);
</script>

<template>
  <TarjetaBase role="region" aria-labelledby="titulo-de-la-produccion" class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 id="titulo-de-la-produccion" class="text-lg font-semibold">Producción esperada de coproductos</h2>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ ayuda }}
        </p>
      </div>
      <span class="flex flex-wrap gap-2">
        <AccionesDeIntercambio
          :permisos="permisosDeIntercambio"
          nombre="producción esperada"
          @exportar="intercambio.exportar"
          @importar="intercambio.abrir"
        />
      </span>
    </div>

    <p v-if="produccion.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!filas.length"
      :icono="Wheat"
      titulo="Este cultivo no tiene coproductos"
      descripcion="Si el ciclo da otro producto de valor además del principal (como el frijol en la milpa), agréguelo en la ficha del cultivo, en Productos, con el papel «coproducto»."
    />
    <form v-else class="space-y-4" novalidate @submit.prevent="produccion.guardar">
      <ul class="space-y-3">
        <li v-for="fila in filas" :key="fila.articuloId">
          <CampoTexto
            v-model="fila.cantidad"
            :etiqueta="`${fila.nombre} (total del ciclo, en ${fila.unidad})`"
            :ayuda="ayudaDeFila(fila)"
            modo-de-entrada="decimal"
            :solo-lectura="!editable"
            :placeholder="editable ? 'Sin anotar' : ''"
          />
          <p
            v-if="produccion.equivalenciaDe(fila)"
            class="mt-1 text-sm text-tierra-600 dark:text-tierra-300"
            aria-live="polite"
          >
            {{ produccion.equivalenciaDe(fila) }}
          </p>
        </li>
      </ul>
      <p v-if="errores.general" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.general }}</p>
      <div v-if="editable" v-permiso="'cultivos.ciclos.editar'" class="flex flex-wrap gap-2">
        <BotonBase
          tipo="submit"
          :icono="Save"
          :cargando="produccion.enviando.value"
          :deshabilitado="!produccion.hayCambios.value"
        >
          Guardar producción esperada
        </BotonBase>
        <BotonBase v-if="produccion.hayCambios.value" variante="fantasma" :icono="Undo2" @click="produccion.deshacer">
          Deshacer cambios
        </BotonBase>
      </div>
    </form>
  </TarjetaBase>
  <VentanaDeImportacion
    :estado="intercambio.estado"
    titulo="Importar producción esperada"
    @elegir="intercambio.elegir"
    @plantilla="intercambio.bajarPlantilla"
    @importar="intercambio.importar"
    @cerrar="intercambio.cerrar"
  />
</template>
