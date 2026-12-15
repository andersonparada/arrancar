<script setup lang="ts">
import { ArrowRightLeft, Hash, HeartCrack, Tag, Trash2, Truck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { esCria } from '../../composables/reproduccion/crias';
import type { FichaDeAnimal } from '../../servicios/animales.api';
import BotonDeDestete from '../reproduccion/BotonDeDestete.vue';

/** Los botones de la ficha del animal: mover, reclasificar, cambiar arete o DIIO, destetar a una cría y eliminar. */
defineProps<{ ficha: FichaDeAnimal; rotulo: string }>();
const emit = defineEmits<{
  mover: [];
  reclasificar: [];
  identificar: [campo: 'arete' | 'diio'];
  eliminar: [];
  vender: [];
  darDeBaja: [];
  recargar: [];
}>();
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <BotonBase v-permiso="'ganaderia.traslados.crear'" :icono="Truck" @click="emit('mover')">Mover</BotonBase>
    <BotonDeDestete v-if="esCria(ficha.categoria)" :animal-id="ficha.id" :rotulo="rotulo" @listo="emit('recargar')" />
    <BotonBase
      v-permiso="'ganaderia.animales.editar'"
      variante="secundario"
      :icono="ArrowRightLeft"
      @click="emit('reclasificar')"
    >
      Cambiar categoría
    </BotonBase>
    <BotonBase
      v-permiso="'ganaderia.animales.editar'"
      variante="secundario"
      :icono="Hash"
      @click="emit('identificar', 'arete')"
    >
      Cambiar arete
    </BotonBase>
    <BotonBase
      v-permiso="'ganaderia.animales.editar'"
      variante="secundario"
      :icono="Hash"
      @click="emit('identificar', 'diio')"
    >
      Cambiar DIIO
    </BotonBase>
    <BotonBase
      v-if="ficha.estado === 'en_hato'"
      v-permiso="'ganaderia.ventas.crear'"
      variante="secundario"
      :icono="Tag"
      @click="emit('vender')"
    >
      Vender
    </BotonBase>
    <BotonBase
      v-if="ficha.estado === 'en_hato'"
      v-permiso="'ganaderia.bajas.crear'"
      variante="secundario"
      :icono="HeartCrack"
      @click="emit('darDeBaja')"
    >
      Dar de baja
    </BotonBase>
    <BotonBase v-permiso="'ganaderia.animales.eliminar'" variante="fantasma" :icono="Trash2" @click="emit('eliminar')">
      Eliminar
    </BotonBase>
  </div>
</template>
