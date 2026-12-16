<script setup lang="ts">
import { Ban, Lock, ScanLine } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { NOMBRES_DE_ESTADO_DE_CONTEO } from '../../composables/conteos/textos-de-conteos';
import type { EstadoDeConteo } from '../../servicios/conteos.api';

/** El estado del conteo y lo que se puede hacer según ese estado y los permisos: contar por arete, cerrar y anular. */
defineProps<{ estado: EstadoDeConteo; falta: string; cerrando: boolean }>();
const emit = defineEmits<{ contar: []; cerrar: []; anular: [] }>();
const tonos = { abierto: 'trigo', cerrado: 'campo', anulado: 'rojo' } as const;
</script>

<template>
  <InsigniaBase :tono="tonos[estado]">{{ NOMBRES_DE_ESTADO_DE_CONTEO[estado] }}</InsigniaBase>
  <BotonBase
    v-if="estado === 'abierto'"
    v-permiso="'ganaderia.conteos.crear'"
    variante="secundario"
    :icono="ScanLine"
    @click="emit('contar')"
  >
    Contar por arete
  </BotonBase>
  <BotonBase
    v-if="estado === 'abierto'"
    v-permiso="'ganaderia.conteos.crear'"
    :icono="Lock"
    :cargando="cerrando"
    :deshabilitado="!!falta"
    @click="emit('cerrar')"
  >
    Cerrar el conteo
  </BotonBase>
  <BotonBase
    v-if="estado !== 'anulado'"
    v-permiso="'ganaderia.conteos.anular'"
    variante="secundario"
    :icono="Ban"
    @click="emit('anular')"
  >
    Anular el conteo
  </BotonBase>
</template>
