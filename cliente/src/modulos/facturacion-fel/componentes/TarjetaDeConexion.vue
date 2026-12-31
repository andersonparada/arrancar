<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearFechaHora } from '@/modulos/core/utilidades/formato';
import {
  accionesDe,
  textoDeLaPrueba,
  TEXTOS_DE_DETENCION,
  TEXTOS_DE_ESTADO,
  TEXTOS_DE_USO,
  type AccionDeConexion,
} from '../composables/edicion-de-conexion';
import type { Conexion } from '../servicios/conexiones.api';

const props = defineProps<{ conexion: Conexion }>();
const emit = defineEmits<{ accion: [accion: AccionDeConexion] }>();

const BOTONES: Record<AccionDeConexion, { texto: string; permiso: string }> = {
  configurar: { texto: 'Configurar y probar', permiso: 'facturacion-fel.conexiones.probar' },
  activar: { texto: 'Activar', permiso: 'facturacion-fel.conexiones.activar' },
  retirar: { texto: 'Retirar', permiso: 'facturacion-fel.conexiones.activar' },
  cerrar: { texto: 'Cerrar', permiso: 'facturacion-fel.conexiones.activar' },
  reanudar: { texto: 'Reanudar', permiso: 'facturacion-fel.conexiones.activar' },
  factura_de_prueba: { texto: 'Enviar factura de prueba', permiso: 'facturacion-fel.conexiones.probar' },
  cambiar_certificador: { texto: 'Cambiar de certificador', permiso: 'facturacion-fel.conexiones.activar' },
  volver_al_portal: { texto: 'Volver al portal', permiso: 'facturacion-fel.conexiones.activar' },
};

const guardadas = computed(() =>
  props.conexion.credenciales
    .filter((una) => una.guardada)
    .map((una) => `Guardada el ${formatearFecha(una.cambiadaEn)}`),
);
</script>

<template>
  <TarjetaBase class="flex h-full flex-col gap-3">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="font-semibold break-words">{{ conexion.nombre }}</p>
        <p class="text-sm text-tierra-500">{{ conexion.certificadorNombre }} · {{ TEXTOS_DE_USO[conexion.uso] }}</p>
      </div>
      <InsigniaBase tono="tierra">{{ TEXTOS_DE_ESTADO[conexion.estado] }}</InsigniaBase>
    </div>
    <p v-if="conexion.esDePractica" class="text-sm font-semibold text-red-700 dark:text-red-400">
      PRÁCTICA: SIN VALIDEZ FISCAL
    </p>
    <p
      v-if="conexion.detenidaEn && conexion.motivoDeDetencion"
      class="text-sm font-medium text-red-700 dark:text-red-400"
    >
      <!-- Una hora como «9:25 a. m.» ya trae su punto. -->
      Detenida desde el {{ formatearFechaHora(conexion.detenidaEn).replace(/\.?$/, '.') }}
      {{ TEXTOS_DE_DETENCION[conexion.motivoDeDetencion] }}
    </p>
    <p class="text-sm break-words">{{ textoDeLaPrueba(conexion) }}</p>
    <p v-if="guardadas.length" class="text-xs text-tierra-500">Credenciales: {{ guardadas.join(', ') }}</p>
    <div class="mt-auto flex flex-wrap justify-end gap-1">
      <span v-for="accion in accionesDe(conexion)" :key="accion" v-permiso="BOTONES[accion].permiso" class="contents">
        <BotonBase variante="fantasma" pequeno @click="emit('accion', accion)">{{ BOTONES[accion].texto }}</BotonBase>
      </span>
    </div>
  </TarjetaBase>
</template>
