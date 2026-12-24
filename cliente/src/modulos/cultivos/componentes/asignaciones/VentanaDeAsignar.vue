<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  porAsignarDe,
  sinFacturaDe,
  type EdicionDeAsignacion,
} from '../../composables/asignaciones/edicion-de-asignacion';
import { OPCIONES_DE_DESTINO } from '../../composables/asignaciones/opciones-de-asignacion';

/** Asignar un costo: a un ciclo o a la bolsa común, con su rubro y monto, y el resumen de lo que va a pasar. */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  falta: string | null;
  resumen: string;
  avisoSinFactura: string;
  ciclos: OpcionDeRegistro[];
  localidades: OpcionDeRegistro[];
  rubros: OpcionDeRegistro[];
}>();
const emit = defineEmits<{ cerrar: []; asignar: [] }>();
const edicion = defineModel<EdicionDeAsignacion>({ required: true });
const sinFactura = computed(() => !!edicion.value.origen && sinFacturaDe(edicion.value.origen));
const disponible = computed(() => (edicion.value.origen ? formatearMonto(porAsignarDe(edicion.value.origen)) : ''));
const avisoFijo = computed(
  () =>
    props.avisoSinFactura ||
    'Un costo sin factura o sin Factura Especial no es deducible del ISR. Si le pagó a un productor o trabajador no inscrito, debió emitir Factura Especial y retener IVA e ISR.',
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Asignar costo" @cerrar="emit('cerrar')">
    <form id="form-asignacion" class="space-y-4" @submit.prevent="emit('asignar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">Falta por asignar: {{ disponible }}</p>
      <p
        v-if="sinFactura"
        class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
        role="note"
      >
        {{ avisoFijo }}
      </p>
      <CampoSelector v-model="edicion.destino" etiqueta="Cargar" :opciones="OPCIONES_DE_DESTINO" requerido />
      <CampoSelector
        v-if="edicion.destino === 'ciclo'"
        v-model="edicion.cicloId"
        etiqueta="Ciclo"
        :opciones="ciclos"
        requerido
        :error="errores.cicloId"
      />
      <CampoSelector
        v-else
        v-model="edicion.localidadId"
        etiqueta="Localidad de la bolsa común"
        :opciones="localidades"
        requerido
        :error="errores.localidadId"
      />
      <CampoSelector v-model="edicion.rubroId" etiqueta="Rubro" :opciones="rubros" requerido :error="errores.rubroId" />
      <CampoTexto
        v-model="edicion.monto"
        etiqueta="Monto a asignar (Q)"
        :revisar="errorDeMonto"
        modo-de-entrada="decimal"
        requerido
        ayuda="Puede asignar una parte y el resto después, a otro ciclo."
        :error="errores.monto"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        contar
        :longitud-maxima="300"
        :error="errores.observaciones"
      />
      <p v-if="resumen" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">{{ resumen }}</p>
      <p v-else-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ falta }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-asignacion" :cargando="enviando" :deshabilitado="!!falta">Asignar</BotonBase>
    </template>
  </VentanaModal>
</template>
