<script setup lang="ts">
import { Copy, Pencil, Trash2 } from 'lucide-vue-next';
import type { Rol } from '../../servicios/roles.api';
import BotonBase from '../BotonBase.vue';
import InsigniaBase from '../InsigniaBase.vue';
import TarjetaBase from '../TarjetaBase.vue';

import { motivoParaNoEliminarRol } from '../../composables/roles/motivo-para-no-eliminar';

/** `soloConsulta`: soporte con el alta terminada no los cambia. */
defineProps<{ rol: Rol; resumen: string; soloConsulta?: boolean }>();
const emit = defineEmits<{ editar: []; copiar: []; eliminar: [] }>();
</script>

<template>
  <TarjetaBase class="flex h-full flex-col gap-2">
    <div class="flex items-start justify-between gap-2">
      <div>
        <p class="font-semibold">{{ rol.nombre }}</p>
        <p v-if="rol.descripcion" class="text-sm text-tierra-600 dark:text-tierra-300">{{ rol.descripcion }}</p>
      </div>
      <InsigniaBase v-if="rol.accesoTotal" tono="trigo">Acceso total</InsigniaBase>
    </div>
    <p class="text-sm text-tierra-500">{{ resumen }}</p>
    <p
      v-if="!soloConsulta && motivoParaNoEliminarRol(rol.totalUsuarios)"
      :id="`motivo-${rol.id}`"
      class="text-xs text-tierra-500"
    >
      {{ motivoParaNoEliminarRol(rol.totalUsuarios) }}
    </p>
    <div v-if="!soloConsulta" class="mt-auto flex flex-wrap justify-end gap-1">
      <BotonBase
        v-permiso="'roles.crear'"
        variante="fantasma"
        pequeno
        :icono="Copy"
        :aria-label="`Copiar el rol ${rol.nombre}`"
        @click="emit('copiar')"
        >Copiar</BotonBase
      >
      <BotonBase v-permiso="'roles.editar'" variante="fantasma" pequeno :icono="Pencil" @click="emit('editar')"
        >Editar</BotonBase
      >
      <BotonBase
        v-permiso="'roles.eliminar'"
        variante="fantasma"
        pequeno
        :icono="Trash2"
        :deshabilitado="rol.totalUsuarios > 0"
        :aria-describedby="rol.totalUsuarios > 0 ? `motivo-${rol.id}` : undefined"
        @click="emit('eliminar')"
        >Eliminar</BotonBase
      >
    </div>
  </TarjetaBase>
</template>
