<script setup lang="ts">
import { Sprout, Trash2, Undo2 } from 'lucide-vue-next';
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import {
  accionesPosibles,
  TEXTOS_DE_ACCION,
  type AccionDePlantacion,
} from '../../composables/plantaciones/acciones-de-plantacion';
import type { EstadoDePlantacion } from '../../servicios/plantaciones.api';

/**
 * Los pasos de la plantación (producción y retiro). Son de Activos fijos: sin ese módulo activo no se ofrecen. El
 * servidor dice al final si se puede; aquí solo se muestran los que corresponden al estado y al permiso.
 */
const props = defineProps<{ estado: EstadoDePlantacion; ligada?: boolean }>();
const emit = defineEmits<{ accion: [accion: AccionDePlantacion] }>();
const activa = usarSesion().moduloActivo('activos-fijos');
const acciones = computed(() => (activa ? accionesPosibles(props.estado, props.ligada) : []));
const ICONOS = { iniciar: Sprout, anular_inicio: Undo2, retirar: Trash2 } as const;
const PERMISOS = {
  iniciar: 'cultivos.plantaciones.iniciar-produccion',
  anular_inicio: 'cultivos.plantaciones.iniciar-produccion',
  retirar: 'cultivos.plantaciones.retirar',
} as const;
</script>

<template>
  <BotonBase
    v-for="accion in acciones"
    :key="accion"
    v-permiso="PERMISOS[accion]"
    :variante="accion === 'iniciar' ? 'primario' : 'fantasma'"
    :icono="ICONOS[accion]"
    @click="emit('accion', accion)"
  >
    {{ TEXTOS_DE_ACCION[accion].boton }}
  </BotonBase>
</template>
