<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import { AYUDA_PRODUCCION } from '../ayuda';
import PreguntaDeCostos from '../componentes/costos/PreguntaDeCostos.vue';
import TarjetasDeRecetas from '../componentes/recetas/TarjetasDeRecetas.vue';
import { usarListaDeRecetas } from '../composables/recetas/usar-lista-de-recetas';
import { VENTANAS_PRODUCCION } from '../textos';

const ventana = VENTANAS_PRODUCCION.recetas;
const { incluirInactivas, registros, cargando, intercambio } = usarListaDeRecetas();
const router = useRouter();
const nueva = () => router.push({ name: 'produccion.recetas.nueva' });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :ayuda="AYUDA_PRODUCCION.recetas">
      <AccionesDeIntercambio :permisos="{ exportar: 'produccion.recetas.exportar' }" @exportar="intercambio.exportar" />
      <BotonBase v-permiso="'produccion.recetas.crear'" :icono="Plus" @click="nueva">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>
    <PreguntaDeCostos />
    <CampoInterruptor v-model="incluirInactivas" class="mb-4 max-w-xs" etiqueta="Ver también las inactivas" />
    <TarjetasDeRecetas :recetas="registros" :cargando="cargando" @nueva="nueva" />
  </div>
</template>
