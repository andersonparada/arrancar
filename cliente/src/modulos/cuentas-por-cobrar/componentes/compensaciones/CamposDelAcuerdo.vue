<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  opcionesDeRespaldo,
  type EdicionDeCompensacion,
} from '../../composables/compensaciones/edicion-de-compensacion';
import { esDeOtroMes } from '../../composables/compensaciones/errores-de-compensacion';
import { notaDeRespaldo } from '../../composables/compensaciones/nota-de-respaldo';
import { fechaDeHoy } from '../../composables/reglas-de-acciones';

/** El papel que firman las dos partes y la fecha. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeCompensacion>({ required: true });
const conPapel = computed(() => edicion.value.tipoDeRespaldo !== 'liquidacion_firmada');
const nota = computed(() => notaDeRespaldo(edicion.value.tipoDeRespaldo));
const otroMes = computed(() => esDeOtroMes(edicion.value.fecha, fechaDeHoy()));
</script>

<template>
  <TarjetaBase class="space-y-4">
    <h2 class="text-base font-semibold">El acuerdo firmado</h2>
    <CampoTexto
      v-model="edicion.referenciaDelAcuerdo"
      etiqueta="Número o nombre del acuerdo"
      requerido
      :longitud-maxima="100"
      ayuda="Por ejemplo: Liquidación 3 de febrero. Después podrá subir la foto del papel."
      :error="errores.referenciaDelAcuerdo"
    />
    <CampoSelector
      v-model="edicion.tipoDeRespaldo"
      etiqueta="Qué firman"
      :opciones="opcionesDeRespaldo()"
      :error="errores.tipoDeRespaldo"
    />
    <p v-if="nota" class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/20" aria-live="polite">
      {{ nota }}
    </p>
    <div v-if="conPapel" class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.numeroDeRespaldo"
        etiqueta="Número de la escritura o contrato"
        requerido
        :longitud-maxima="60"
        :error="errores.numeroDeRespaldo"
      />
      <CampoTexto
        v-model="edicion.fechaDeRespaldo"
        etiqueta="Fecha de la escritura o contrato"
        tipo="date"
        requerido
        :error="errores.fechaDeRespaldo"
      />
    </div>
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" ayuda="Vacía es hoy." :error="errores.fecha" />
    <CampoTexto
      v-if="otroMes || errores.motivoDeLaFecha"
      v-model="edicion.motivoDeLaFecha"
      etiqueta="Por qué la fecha es de otro mes"
      requerido
      :longitud-maxima="300"
      :error="errores.motivoDeLaFecha"
    />
    <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :longitud-maxima="500" />
  </TarjetaBase>
</template>
