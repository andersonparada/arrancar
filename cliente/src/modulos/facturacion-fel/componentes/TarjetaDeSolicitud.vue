<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';
import {
  documentoDeLaTarjeta,
  explicacionDe,
  textoDelEstado,
  tituloDe,
  type BotonDeSolicitud,
} from '../composables/estado-de-solicitud';
import type { Solicitud } from '../servicios/solicitudes.api';

const props = defineProps<{ solicitud: Solicitud; boton: BotonDeSolicitud; cargando?: boolean }>();
const sesion = usarSesion();
const documento = computed(() => documentoDeLaTarjeta(props.solicitud, sesion.puede));
const emit = defineEmits<{ accion: [] }>();

const insignia = computed(() => {
  if (props.solicitud.clase === 'prueba') return 'Prueba';
  return props.solicitud.autoaprobada ? 'Autoaprobada' : undefined;
});
const detalles = computed(() => {
  const { solicitud } = props;
  const { emitidoEn, solicitadaPor, conexion, serie, numero, estado, proximoIntentoEn } = solicitud;
  const espera = (estado === 'pendiente' || estado === 'incierta') && !solicitud.puede.esperaReanudar;
  return [
    { etiqueta: 'Emitida', valor: formatearFechaHora(emitidoEn), largo: true },
    { etiqueta: 'La pidió', valor: solicitadaPor },
    { etiqueta: 'Conexión', valor: conexion },
    ...(serie ? [{ etiqueta: 'Serie y número', valor: `${serie} ${numero}`, largo: true }] : []),
    ...(espera ? [{ etiqueta: 'Próximo intento', valor: formatearFechaHora(proximoIntentoEn), largo: true }] : []),
  ];
});
</script>

<template>
  <TarjetaDeRegistro
    :titulo="tituloDe(solicitud)"
    :detalles="detalles"
    :insignia="insignia"
    permiso="facturacion-fel.solicitudes.ver"
    sin-editar
  >
    <template #destacado>
      <p v-if="documento" class="text-sm">
        <RouterLink
          v-if="documento.ventaId"
          class="font-medium underline underline-offset-2"
          :to="{
            name: 'cuentas-por-cobrar.venta',
            params: { ventaId: documento.ventaId },
            query: { de: 'por-certificar' },
          }"
        >
          {{ documento.texto }}
        </RouterLink>
        <span v-else>{{ documento.texto }}</span>
      </p>
      <p class="text-sm font-medium">{{ textoDelEstado(solicitud) }}</p>
      <p v-if="explicacionDe(solicitud)" class="text-sm wrap-anywhere text-tierra-600 dark:text-tierra-300">
        {{ explicacionDe(solicitud) }}
      </p>
      <p v-if="solicitud.esDePractica" class="text-xs font-semibold text-red-700 dark:text-red-400">
        PRÁCTICA: SIN VALIDEZ FISCAL
      </p>
    </template>
    <template #acciones-extra>
      <BotonBase
        :variante="boton.accion === 'resolver' || boton.accion === 'registrar' ? 'primario' : 'secundario'"
        :cargando="cargando"
        pequeno
        @click="emit('accion')"
      >
        {{ boton.texto }}
      </BotonBase>
    </template>
  </TarjetaDeRegistro>
</template>
