<script setup lang="ts">
import { ListChecks, ShieldCheck } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { filtrarCatalogo, marcarVerYExportar } from '../../composables/roles/seleccion-de-permisos';
import type { GrupoPermisos } from '../../servicios/roles.api';
import BotonBase from '../BotonBase.vue';
import CampoTexto from '../CampoTexto.vue';

/** Los permisos del catálogo agrupados por módulo, con buscador y «Marcar ver y exportar» sobre lo mostrado. */
const props = defineProps<{ catalogo: GrupoPermisos[] }>();
const permisos = defineModel<string[]>({ required: true });
const busqueda = ref('');
const mostrados = computed(() => filtrarCatalogo(props.catalogo, busqueda.value));
const hayReservados = computed(() => props.catalogo.some((g) => g.permisos.some((p) => p.reservado)));
const marcar = () => (permisos.value = marcarVerYExportar(permisos.value, mostrados.value));
</script>

<template>
  <div class="space-y-4">
    <div class="space-y-2">
      <!-- Enter en el buscador no debe guardar el rol. -->
      <CampoTexto v-model="busqueda" etiqueta="Buscar permisos" sin-correccion @keydown.enter.prevent />
      <div class="flex flex-wrap items-center justify-between gap-2">
        <BotonBase variante="secundario" pequeno :icono="ListChecks" :deshabilitado="!mostrados.length" @click="marcar">
          {{ busqueda.trim() ? 'Marcar ver y exportar de lo encontrado' : 'Marcar ver y exportar' }}
        </BotonBase>
        <p class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
          {{ permisos.length === 1 ? '1 permiso marcado' : `${permisos.length} permisos marcados` }}
        </p>
      </div>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        «Marcar ver y exportar» no marca los que dan alcance sobre todos los registros («ver todos»)<template
          v-if="hayReservados"
          >, ni los reservados (sueldos, datos de salud y embargos)</template
        >: márquelos a mano si hacen falta.
      </p>
    </div>
    <p v-if="!mostrados.length" class="text-sm">Ningún permiso coincide. Pruebe con otra palabra.</p>
    <fieldset
      v-for="grupo in mostrados"
      :key="grupo.modulo"
      class="rounded-xl ring-1 ring-tierra-200 dark:ring-tierra-700"
    >
      <legend class="ml-3 flex items-center gap-1.5 px-1 text-sm font-semibold">
        <ShieldCheck class="size-4 text-campo-600" aria-hidden="true" />{{ grupo.nombre }}
      </legend>
      <div class="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
        <label
          v-for="permiso in grupo.permisos"
          :key="permiso.clave"
          class="flex cursor-pointer items-start gap-2.5 rounded-lg p-2 hover:bg-tierra-50 dark:hover:bg-tierra-800"
        >
          <input
            v-model="permisos"
            type="checkbox"
            :value="permiso.clave"
            class="mt-0.5 size-4 rounded accent-campo-700"
          />
          <span class="text-sm">
            {{ permiso.descripcion }}
            <span v-if="permiso.reservado" class="ml-1 rounded-full bg-trigo-300/50 px-2 text-xs dark:bg-trigo-500/30"
              >Reservado</span
            >
            <span class="block font-mono text-xs break-all text-tierra-400">{{ permiso.clave }}</span>
          </span>
        </label>
      </div>
    </fieldset>
  </div>
</template>
