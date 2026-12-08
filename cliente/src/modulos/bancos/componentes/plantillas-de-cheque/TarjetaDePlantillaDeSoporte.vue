<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  textoDePruebas,
  textoDeUso,
  tieneDeFabrica,
} from '../../composables/plantillas-de-cheque/historia-de-plantillas';
import type { PlantillaDeSoporte } from '../../servicios/tipos-de-plantillas-de-soporte';

/**
 * Una base de cheque de la instalación: su nombre y versión vigente, si las cuentas la pueden elegir y cuánto se usa.
 * Todo lleva a su historia, donde se publican versiones nuevas; aquí solo van los cambios de estado.
 */
const props = defineProps<{ base: PlantillaDeSoporte }>();
const emit = defineEmits<{ inactivar: []; reactivar: []; 'de-fabrica': [] }>();
const historia = () => ({ name: 'plataforma-plantillas-de-cheque.historia', params: { clave: props.base.clave } });
</script>

<template>
  <TarjetaBase class="flex h-full flex-col gap-3">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <RouterLink
          :to="historia()"
          class="block truncate font-semibold hover:underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
        >
          {{ base.ultima.nombre }}
        </RouterLink>
        <p class="truncate font-mono text-xs text-tierra-500">{{ base.clave }}</p>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <InsigniaBase tono="tierra">Versión {{ base.ultima.numero }}</InsigniaBase>
        <InsigniaBase v-if="!base.ultima.activa" tono="rojo">Inactiva</InsigniaBase>
      </div>
    </div>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ base.ultima.descripcion }}</p>
    <dl class="grid grid-cols-1 gap-y-1.5 text-sm sm:grid-cols-2 sm:gap-x-4">
      <div>
        <dt class="text-xs text-tierra-500">Quién la usa</dt>
        <dd>{{ textoDeUso(base.uso) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Pruebas de alineación</dt>
        <dd>{{ textoDePruebas(base.uso) }}</dd>
      </div>
    </dl>
    <div class="mt-auto flex flex-wrap items-center justify-end gap-1">
      <RouterLink
        :to="historia()"
        class="inline-flex items-center rounded-lg px-2 py-1 text-sm font-medium text-campo-700 hover:underline dark:text-campo-400"
      >
        Historia y nueva versión
      </RouterLink>
      <BotonBase v-if="tieneDeFabrica(base.clave)" variante="fantasma" pequeno @click="emit('de-fabrica')">
        Volver a la de fábrica
      </BotonBase>
      <BotonBase variante="fantasma" pequeno @click="base.ultima.activa ? emit('inactivar') : emit('reactivar')">
        {{ base.ultima.activa ? 'Inactivar' : 'Reactivar' }}
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
