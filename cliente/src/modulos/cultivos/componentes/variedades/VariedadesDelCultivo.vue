<script setup lang="ts">
import { Pencil, Plus, Sprout, Trash2 } from 'lucide-vue-next';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { Variedad } from '../../servicios/variedades.api';

/** Las variedades de un cultivo (Burley, Criollo…), con sus acciones según el permiso. */
defineProps<{ variedades: Variedad[]; cargando: boolean }>();
const PERMISOS_DE_INTERCAMBIO = { importar: 'cultivos.cultivos.importar', exportar: 'cultivos.cultivos.exportar' };
const emit = defineEmits<{
  nueva: [];
  editar: [variedad: Variedad];
  eliminar: [variedad: Variedad];
  exportar: [];
  importar: [];
}>();
</script>

<template>
  <TarjetaBase role="region" aria-labelledby="titulo-de-variedades">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="titulo-de-variedades" class="text-lg font-semibold">Variedades</h2>
      <span class="flex flex-wrap gap-2">
        <AccionesDeIntercambio
          :permisos="PERMISOS_DE_INTERCAMBIO"
          nombre="variedades"
          @exportar="emit('exportar')"
          @importar="emit('importar')"
        />
        <BotonBase v-permiso="'cultivos.cultivos.editar'" variante="secundario" :icono="Plus" @click="emit('nueva')">
          Nueva variedad
        </BotonBase>
      </span>
    </div>
    <p v-if="cargando" class="mt-3 text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!variedades.length"
      class="mt-3"
      :icono="Sprout"
      titulo="Este cultivo no tiene variedades"
      descripcion="Son opcionales: agréguelas si siembra más de una clase de este cultivo y quiere separarlas en sus informes."
    />
    <ul v-else class="mt-3 divide-y divide-tierra-200 dark:divide-tierra-700">
      <li
        v-for="variedad in variedades"
        :key="variedad.id"
        class="flex flex-wrap items-center justify-between gap-2 py-2"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span class="truncate font-medium">{{ variedad.nombre }}</span>
          <InsigniaBase v-if="!variedad.activo" tono="rojo">Inactiva</InsigniaBase>
        </span>
        <span class="flex gap-1">
          <BotonBase
            v-permiso="'cultivos.cultivos.editar'"
            variante="fantasma"
            pequeno
            :icono="Pencil"
            @click="emit('editar', variedad)"
          >
            Editar
          </BotonBase>
          <BotonBase
            v-permiso="'cultivos.cultivos.eliminar'"
            variante="fantasma"
            pequeno
            :icono="Trash2"
            @click="emit('eliminar', variedad)"
          >
            Eliminar
          </BotonBase>
        </span>
      </li>
    </ul>
  </TarjetaBase>
</template>
