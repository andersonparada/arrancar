<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  CLASES_DE_CAMBIO,
  destinosDe,
  nombreDeRenglon,
  vigenteTrasElCambio,
  type EdicionDeCambio,
} from '../../composables/presupuestos/cambio';
import type { Renglon } from '../../servicios/presupuestos.api';

const props = defineProps<{
  renglones: Renglon[];
  errores: Record<string, string>;
  enviando: boolean;
  exigeMotivo: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeCambio>({ required: true });
const destinos = computed(() => (edicion.value.renglon ? destinosDe(edicion.value.renglon, props.renglones) : []));
const quedara = computed(() => vigenteTrasElCambio(edicion.value));
</script>

<template>
  <VentanaModal :abierta="!!edicion.renglon" titulo="Cambiar lo aprobado" @cerrar="emit('cerrar')">
    <form v-if="edicion.renglon" id="form-cambio" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        <strong>{{ nombreDeRenglon(edicion.renglon) }}</strong
        >: vigente {{ formatearMonto(edicion.renglon.montoVigente) }}.
      </p>
      <CampoSelector
        v-model="edicion.clase"
        etiqueta="Qué hacer"
        :opciones="opcionesDeLista(CLASES_DE_CAMBIO, false)"
      />
      <CampoSelector
        v-if="edicion.clase === 'traslado'"
        v-model="edicion.renglonDestinoId"
        etiqueta="Pasarlo a"
        requerido
        texto-vacio="Elija a dónde"
        :opciones="destinos"
        :ayuda="destinos.length ? undefined : 'No hay otro renglón que mida lo mismo.'"
      />
      <CampoTexto
        v-model="edicion.monto"
        etiqueta="Monto (Q)"
        modo-de-entrada="decimal"
        requerido
        :error="errores.monto"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        :requerido="exigeMotivo"
        :longitud-maxima="300"
        :error="errores.motivo"
      />
      <p v-if="quedara !== null" role="status" class="text-sm font-medium">
        Este renglón quedará en {{ formatearMonto(quedara) }}. Lo original no se borra.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-cambio" :cargando="enviando">Guardar cambio</BotonBase>
    </template>
  </VentanaModal>
</template>
