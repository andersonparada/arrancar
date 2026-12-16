<script setup lang="ts">
import { FileX, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDelReporte from '../componentes/reportes/EncabezadoDelReporte.vue';
import SeccionDeReporte from '../componentes/reportes/SeccionDeReporte.vue';
import { tituloDeAnimal } from '../composables/animales/filtros-del-hato';
import { usarKardexDelAnimal } from '../composables/reportes/usar-kardex-del-animal';

/** El kárdex de un animal: toda su vida de la más antigua a la más reciente, para leer, imprimir o llevar a Excel. */
const props = defineProps<{ animalId: string }>();
const k = usarKardexDelAnimal(props.animalId);
const volver = {
  texto: 'Volver a la ficha del animal',
  ruta: { name: 'ganaderia.animales.ficha', params: { animalId: props.animalId } },
};
const imprimir = (): void => window.print();
</script>

<template>
  <div v-if="k.kardex.value && k.vista.value" class="space-y-4">
    <EncabezadoPagina
      :titulo="`Kárdex de ${tituloDeAnimal(k.kardex.value.ficha)}`"
      descripcion="Toda la historia del animal, de su alta a su baja."
      :volver="volver"
      class="print:hidden"
    >
      <AccionesDeIntercambio :permisos="{ exportar: 'ganaderia.reportes.exportar' }" @exportar="k.exportar" />
      <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>
    <EncabezadoDelReporte titulo="Kárdex del animal" :lineas="k.lineas.value" :vista="k.vista.value" />
    <SeccionDeReporte
      v-for="(seccion, indice) in k.vista.value.secciones"
      :key="indice"
      :seccion="seccion"
      titulo="Kárdex del animal"
    />
  </div>
  <p v-else-if="k.cargando.value" class="text-sm text-tierra-500" role="status">Armando el kárdex…</p>
  <EstadoVacio
    v-else
    :icono="FileX"
    titulo="No se pudo armar el kárdex"
    :descripcion="
      k.fallo.value ? 'Revise su conexión o sus permisos e intente de nuevo.' : 'El animal no existe o no lo ve.'
    "
  />
</template>
