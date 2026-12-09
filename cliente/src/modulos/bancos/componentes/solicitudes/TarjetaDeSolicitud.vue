<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  detallesDeSolicitud,
  insigniaDeSolicitud,
  type SolicitudConMoneda,
  tituloDeSolicitud,
} from '../../composables/solicitudes/detalles-de-solicitud';

/**
 * La tarjeta de una solicitud: qué se pide, cuánto y cuántas aprobaciones lleva. Cada botón aparece solo si el
 * servidor dice que quien mira puede hacer esa acción (y tiene el permiso).
 */
defineProps<{ registro: SolicitudConMoneda }>();
defineEmits<{ ver: []; aprobar: []; rechazar: []; cancelar: []; referencia: [] }>();
</script>

<template>
  <TarjetaDeRegistro
    :titulo="tituloDeSolicitud(registro)"
    :detalles="detallesDeSolicitud(registro)"
    permiso="bancos.solicitudes.ver"
    :insignia="insigniaDeSolicitud(registro)"
    sin-editar
  >
    <template #destacado>
      <p class="text-sm font-semibold text-campo-700 dark:text-campo-400">
        {{ formatearMonto(registro.monto, registro.moneda) }}
      </p>
    </template>
    <template #acciones-extra>
      <BotonBase variante="fantasma" pequeno @click="$emit('ver')">Ver historia</BotonBase>
      <BotonBase
        v-if="registro.puedeCancelar"
        variante="fantasma"
        pequeno
        :aria-label="`Cancelar la solicitud ${registro.numero}`"
        @click="$emit('cancelar')"
      >
        Cancelar
      </BotonBase>
      <BotonBase
        v-if="registro.puedeRechazar"
        v-permiso="'bancos.solicitudes.aprobar'"
        variante="fantasma"
        pequeno
        :aria-label="`Rechazar la solicitud ${registro.numero}`"
        @click="$emit('rechazar')"
      >
        Rechazar
      </BotonBase>
      <BotonBase
        v-if="registro.puedeRegistrarReferencia"
        v-permiso="'bancos.solicitudes.registrar-referencia'"
        variante="secundario"
        pequeno
        @click="$emit('referencia')"
      >
        {{ registro.ejecutadaEn ? 'Corregir referencia' : 'Registrar referencia' }}
      </BotonBase>
      <BotonBase
        v-if="registro.puedeAprobar"
        v-permiso="'bancos.solicitudes.aprobar'"
        pequeno
        :aria-label="`Aprobar la solicitud ${registro.numero}`"
        @click="$emit('aprobar')"
      >
        Aprobar
      </BotonBase>
    </template>
  </TarjetaDeRegistro>
</template>
