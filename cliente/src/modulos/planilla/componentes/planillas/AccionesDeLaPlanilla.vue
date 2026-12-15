<script setup lang="ts">
import { Calculator, CircleCheck, CopyPlus, HandCoins, Trash2, Undo2, Ban } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { AccionesDeLaPlanilla } from '../../composables/planillas/edicion-de-planilla';
import type { EstadoDePlanilla } from '../../servicios/planillas.api';

/**
 * Los botones de la ficha: solo los del estado de la planilla y los que el usuario puede usar. Calcular y aprobar
 * trabajan con dinero, así que también piden ver montos. El servidor vuelve a validar cada acción.
 */
defineProps<{ acciones: AccionesDeLaPlanilla; estado: EstadoDePlanilla; veMontos: boolean; trabajando: boolean }>();
const emit = defineEmits<{
  calcular: [];
  aprobar: [];
  pagar: [];
  volverABorrador: [];
  anular: [];
  descartar: [];
  complementaria: [];
}>();
</script>

<template>
  <BotonBase
    v-if="acciones.pagar && veMontos"
    v-permiso="'planilla.pagos.pagar'"
    :icono="HandCoins"
    :deshabilitado="trabajando"
    @click="emit('pagar')"
  >
    Pagar
  </BotonBase>
  <BotonBase
    v-if="acciones.aprobar && veMontos"
    v-permiso="'planilla.planillas.aprobar'"
    :icono="CircleCheck"
    :deshabilitado="trabajando"
    @click="emit('aprobar')"
  >
    Aprobar
  </BotonBase>
  <BotonBase
    v-if="acciones.calcular && veMontos"
    v-permiso="'planilla.planillas.calcular'"
    :variante="estado === 'calculada' ? 'secundario' : 'primario'"
    :icono="Calculator"
    :cargando="trabajando"
    @click="emit('calcular')"
  >
    {{ estado === 'calculada' ? 'Volver a calcular' : 'Calcular' }}
  </BotonBase>
  <BotonBase
    v-if="acciones.volverABorrador"
    v-permiso="'planilla.planillas.calcular'"
    variante="secundario"
    :icono="Undo2"
    :deshabilitado="trabajando"
    @click="emit('volverABorrador')"
  >
    Volver a borrador
  </BotonBase>
  <BotonBase
    v-if="acciones.complementaria"
    v-permiso="'planilla.planillas.crear'"
    variante="secundario"
    :icono="CopyPlus"
    :deshabilitado="trabajando"
    @click="emit('complementaria')"
  >
    Crear complementaria
  </BotonBase>
  <BotonBase
    v-if="acciones.anular"
    v-permiso="'planilla.planillas.anular'"
    variante="peligro"
    :icono="Ban"
    :deshabilitado="trabajando"
    @click="emit('anular')"
  >
    Anular
  </BotonBase>
  <BotonBase
    v-if="acciones.descartar"
    v-permiso="'planilla.planillas.anular'"
    variante="peligro"
    :icono="Trash2"
    :deshabilitado="trabajando"
    @click="emit('descartar')"
  >
    Descartar
  </BotonBase>
</template>
