<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { usarCambios } from '../../composables/presupuestos/usar-cambios';
import type { usarNoPrevisto } from '../../composables/presupuestos/usar-no-previsto';
import type { Renglon } from '../../servicios/presupuestos.api';
import type { Rubro } from '../../servicios/rubros.api';
import VentanaDeCambio from './VentanaDeCambio.vue';
import VentanaDeNoPrevisto from './VentanaDeNoPrevisto.vue';
import type { Reactive } from 'vue';

/** Los composables de la página, ya reactivos: aquí solo se muestran sus ventanas. */
type DeLaPagina<T extends (...args: never[]) => object> = Reactive<ReturnType<T>>;

const props = defineProps<{
  cambio: DeLaPagina<typeof usarCambios>;
  noPrevisto: DeLaPagina<typeof usarNoPrevisto>;
  cambiable: boolean;
  renglones: Renglon[];
  meses: string[];
  rubros: Rubro[];
  veRubros: boolean;
}>();
const { cambio, noPrevisto } = props;
</script>

<template>
  <BotonBase v-if="cambiable" variante="secundario" :icono="Plus" @click="noPrevisto.abrir">
    Agregar algo no previsto
  </BotonBase>
  <VentanaDeCambio
    v-model="cambio.edicion"
    :renglones="renglones"
    :errores="cambio.errores"
    :enviando="cambio.enviando"
    :exige-motivo="cambio.exigeMotivo()"
    @cerrar="cambio.cerrar"
    @guardar="cambio.guardar"
  />
  <VentanaDeNoPrevisto
    v-model="noPrevisto.edicion"
    :rubros="rubros"
    :ve-rubros="veRubros"
    :renglones="renglones"
    :meses="meses"
    :errores="noPrevisto.errores"
    :enviando="noPrevisto.enviando"
    :exige-motivo="noPrevisto.exigeMotivo()"
    @cerrar="noPrevisto.cerrar"
    @guardar="noPrevisto.guardar"
  />
</template>
