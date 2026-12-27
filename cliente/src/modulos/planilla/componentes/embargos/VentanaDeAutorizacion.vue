<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { porQueNoLaResuelve, TITULOS_DE_AUTORIZACION } from '../../composables/embargos/textos-de-autorizaciones';
import { casillaDeAutorizar } from '../../composables/embargos/casilla-de-autorizar';
import type { usarDecisionDeAutorizacion } from '../../composables/embargos/usar-decision-de-autorizacion';
import DetalleDeAutorizacion from './DetalleDeAutorizacion.vue';

/** Revisar una solicitud y decidirla. Lo que quien mira no puede hacer no se ofrece, y se dice por qué. */
const props = defineProps<{ pantalla: ReturnType<typeof usarDecisionDeAutorizacion> }>();
const { abierta, detalle, nota, revisado, enviando, errores } = props.pantalla;

const solicitud = computed(() => detalle.value?.autorizacion ?? null);
const pendiente = computed(() => solicitud.value?.estado === 'solicitada');
const impedimento = computed(() => (solicitud.value ? porQueNoLaResuelve(solicitud.value) : null));
const casilla = computed(() => (solicitud.value ? casillaDeAutorizar(solicitud.value) : null));
const titulo = computed(() => (solicitud.value ? TITULOS_DE_AUTORIZACION[solicitud.value.tipo] : 'Solicitud'));
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="titulo" ancha enfocar-titulo @cerrar="pantalla.cerrar">
    <p v-if="!detalle" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <div v-else class="space-y-4">
      <DetalleDeAutorizacion :detalle="detalle" />
      <p v-if="pendiente && impedimento" class="text-sm font-medium" role="status">{{ impedimento }}</p>
      <template v-if="pendiente && !impedimento && casilla">
        <label class="flex min-h-11 items-start gap-2 text-sm">
          <input v-model="revisado" type="checkbox" class="mt-1 size-4" />
          {{ casilla }}
        </label>
        <p v-if="errores.revisado" class="text-sm text-red-600" role="alert">{{ errores.revisado }}</p>
      </template>
      <CampoTexto
        v-if="(pendiente && !impedimento) || solicitud?.sePuedeQuitar"
        v-model="nota"
        :etiqueta="pendiente ? 'Nota (opcional)' : 'Motivo para dejarla sin efecto'"
        multilinea
        :longitud-maxima="300"
        :error="errores.nota"
      />
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cerrar</BotonBase>
      <template v-if="solicitud">
        <BotonBase
          v-if="pendiente && solicitud.esMia"
          variante="secundario"
          :cargando="enviando"
          @click="pantalla.decidir('retirar')"
        >
          Retirar la solicitud
        </BotonBase>
        <span v-if="pendiente && !impedimento" v-permiso="'planilla.embargos.autorizar'" class="contents">
          <BotonBase variante="peligro" :cargando="enviando" @click="pantalla.decidir('rechazar')">Rechazar</BotonBase>
          <BotonBase :cargando="enviando" @click="pantalla.decidir('autorizar')">Autorizar</BotonBase>
        </span>
        <span v-if="solicitud.sePuedeQuitar" v-permiso="'planilla.retenciones.solicitar_liberacion'" class="contents">
          <BotonBase variante="secundario" :cargando="enviando" @click="pantalla.decidir('quitar')">
            Dejar sin efecto
          </BotonBase>
        </span>
      </template>
    </template>
  </VentanaModal>
</template>
