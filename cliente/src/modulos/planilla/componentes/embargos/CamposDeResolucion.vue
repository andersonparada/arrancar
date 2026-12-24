<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  NOMBRES_DE_RESOLUCION,
  camposDeResolucion,
  preguntaSiFavorece,
  type EdicionDeResolucion,
} from '../../composables/embargos/edicion-de-resolucion';
import { opcionesDe } from '../../composables/embargos/textos-del-oficio';
import CamposDelLevantamiento from './CamposDelLevantamiento.vue';
import OrdenesNombradas from './OrdenesNombradas.vue';

/** Lo que dice la resolución; cada tipo pide solo lo suyo. */
defineProps<{ errores: Record<string, string>; otras: { id: string; texto: string }[] }>();
const edicion = defineModel<EdicionDeResolucion>({ required: true });
const tipos = opcionesDe(NOMBRES_DE_RESOLUCION);
const FAVORECE: { valor: 'si' | 'no'; texto: string }[] = [
  { valor: 'no', texto: 'No la favorece' },
  { valor: 'si', texto: 'Sí la favorece' },
];
const campos = computed(() => camposDeResolucion(edicion.value.tipo));
</script>

<template>
  <div class="space-y-3">
    <CampoSelector
      v-model="edicion.tipo"
      etiqueta="¿Qué dice?"
      requerido
      texto-vacio="Elija según la resolución"
      :opciones="tipos"
      :error="errores.tipo"
    />
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-if="!edicion.sinNumero"
        v-model="edicion.numero"
        etiqueta="Número de oficio o resolución"
        requerido
        :longitud-maxima="60"
        :error="errores.numero"
      />
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
      <CampoTexto
        v-model="edicion.recibidaEl"
        etiqueta="Recibida el"
        tipo="date"
        requerido
        :error="errores.recibidaEl"
      />
      <CampoTexto
        v-model="edicion.recibidaPor"
        etiqueta="Quién la recibió (nombre y puesto)"
        requerido
        :longitud-maxima="150"
        :error="errores.recibidaPor"
      />
    </div>
    <CampoInterruptor v-model="edicion.sinNumero" etiqueta="No trae número" />
    <CamposDelLevantamiento v-if="campos.pideDestino" v-model="edicion" :errores="errores" />
    <CampoTexto
      v-if="campos.pideMonto"
      v-model="edicion.montoAlcanzado"
      etiqueta="Monto que alcanza (si lo dice)"
      modo-de-entrada="decimal"
      placeholder="0.00"
      :error="errores.montoAlcanzado"
    />
    <OrdenesNombradas v-if="otras.length" v-model="edicion.otras" :otras="otras" />
    <CampoSelector
      v-if="preguntaSiFavorece(edicion)"
      v-model="edicion.favoreceAEsta"
      etiqueta="¿Favorece a la orden en la que la está registrando?"
      requerido
      texto-vacio="Elija según la resolución"
      :opciones="FAVORECE"
      :error="errores.favoreceAEsta"
    />
    <CampoTexto v-model="edicion.notas" etiqueta="Notas (opcional)" multilinea :longitud-maxima="300" />
  </div>
</template>
