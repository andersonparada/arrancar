<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import { AYUDA_DE_ALIMENTOS_ATRASADOS } from '../../composables/descuentos/textos-de-descuentos';
import { atrasosPorSeparar } from '../../composables/embargos/edicion-del-oficio';
import {
  NOMBRES_DE_ALCANCE,
  NOMBRES_DE_ATRASOS,
  NOMBRES_DE_INICIO,
  opcionesDe,
} from '../../composables/embargos/textos-del-oficio';

/** Lo que solo dicen los oficios de alimentos: desde cuándo rigen, los atrasos y lo ya retenido. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const inicios = opcionesDe(NOMBRES_DE_INICIO);
const atrasos = opcionesDe(NOMBRES_DE_ATRASOS);
const alcances = opcionesDe(NOMBRES_DE_ALCANCE);
const separar = computed(
  () =>
    edicion.value.traeAtrasos === 'si' &&
    atrasosPorSeparar(edicion.value.alimentosAtrasadosDesde, edicion.value.fechaDeNotificacion),
);
</script>

<template>
  <div class="space-y-3">
    <CampoSelector
      v-model="edicion.inicioSegunElOficio"
      etiqueta="¿Desde cuándo rige, según el oficio?"
      requerido
      texto-vacio="Elija según el oficio"
      :opciones="inicios"
      :error="errores.inicioSegunElOficio"
    />
    <CampoTexto
      v-if="edicion.inicioSegunElOficio === 'fecha'"
      v-model="edicion.rigeDesde"
      etiqueta="Rige desde"
      tipo="date"
      requerido
      :error="errores.rigeDesde"
    />
    <CampoSelector
      v-model="edicion.traeAtrasos"
      etiqueta="¿Manda cobrar atrasos?"
      requerido
      texto-vacio="Elija según el oficio"
      :opciones="atrasos"
      :error="errores.traeAtrasos"
    />
    <div v-if="edicion.traeAtrasos === 'si'" class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.alimentosAtrasadosDesde"
        etiqueta="Atrasos desde"
        tipo="date"
        requerido
        :ayuda="AYUDA_DE_ALIMENTOS_ATRASADOS"
        :error="errores.alimentosAtrasadosDesde"
      />
      <CampoTexto
        v-model="edicion.montoDeAtrasos"
        etiqueta="Monto de atrasos (si lo dice)"
        modo-de-entrada="decimal"
        placeholder="0.00"
        :error="errores.montoDeAtrasos"
      />
    </div>
    <p v-if="separar" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
      Hay atrasos de más de seis meses. Regístrelo como dos órdenes: una con la pensión del mes y los atrasos recientes,
      y otra con los más antiguos.
    </p>
    <CampoSelector
      v-model="edicion.alcanzaLoRetenido"
      etiqueta="¿Alcanza lo ya retenido a otros embargos?"
      requerido
      texto-vacio="Elija según el oficio"
      :opciones="alcances"
      :error="errores.alcanzaLoRetenido"
    />
  </div>
</template>
