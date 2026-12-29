<script setup lang="ts">
import { computed } from 'vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import RevisionDeFigura from '../componentes/dibujos/RevisionDeFigura.vue';
import SelectorDeKml from '../componentes/dibujos/SelectorDeKml.vue';
import TerrenosDelArchivo from '../componentes/dibujos/TerrenosDelArchivo.vue';
import { usarArchivoKml } from '../composables/dibujos/usar-archivo-kml';

const props = defineProps<{ parcelaId: string }>();
const c = usarArchivoKml(props.parcelaId);
const { parcela, cargando, leyendo, problema, terrenos, figura, elegido, clave, enviando } = c;
const volver = computed(() => ({
  texto: 'Volver a la parcela',
  ruta: { name: 'parcelas.parcelas.ficha', params: { parcelaId: props.parcelaId }, query: { pestana: 'dibujo' } },
}));
</script>

<template>
  <div v-if="parcela" class="mx-auto max-w-2xl space-y-4">
    <EncabezadoPagina
      titulo="Dibujo desde un archivo KML"
      :descripcion="`${parcela.codigo} · ${parcela.nombre}`"
      :volver="volver"
    />
    <SelectorDeKml :leyendo="leyendo" :problema="problema" @elegido="c.leer" />
    <TerrenosDelArchivo :terrenos="terrenos" :elegido="elegido" @elegir="c.elegir" />
    <RevisionDeFigura v-if="figura" :key="clave" :figura="figura" :enviando="enviando" @guardar="c.guardar" />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
</template>
