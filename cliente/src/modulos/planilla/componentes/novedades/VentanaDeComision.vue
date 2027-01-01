<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Concepto } from '../../servicios/conceptos.api';
import type { Trabajador } from '../../servicios/trabajadores.api';
import type { EdicionDeComision } from '../../composables/novedades/edicion-de-comision';

/** Anotar la comisión de una persona: lo ganado, lo devuelto y los días en que se ganó. */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  personas: Trabajador[];
  conceptos: Concepto[];
  porPagar: number | null;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeComision>({ required: true });
const personas = () => props.personas.map((p) => ({ valor: p.id, texto: p.nombre }));
const conceptos = () => props.conceptos.map((c) => ({ valor: c.id, texto: c.nombre }));
const DIAS = [
  { valor: 'mes', texto: 'De todo un mes' },
  { valor: 'planilla', texto: 'De los días de esta planilla' },
];
const MOMENTOS = [
  { valor: 'venta', texto: 'Al vender' },
  { valor: 'cobro', texto: 'Al cobrar' },
];
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anotar comisión" @cerrar="emit('cerrar')">
    <form id="form-de-comision" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoSelector
        v-model="edicion.trabajadorId"
        etiqueta="Persona"
        requerido
        :opciones="personas()"
        :error="errores.trabajadorId"
      />
      <CampoSelector
        v-model="edicion.conceptoId"
        etiqueta="Concepto"
        requerido
        :opciones="conceptos()"
        :error="errores.conceptoId"
      />
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha del pago" tipo="date" requerido :error="errores.fecha" />
      <CampoTexto
        v-model="edicion.bruta"
        etiqueta="Comisión ganada (Q)"
        requerido
        modo-de-entrada="decimal"
        :error="errores.bruta"
      />
      <CampoTexto
        v-model="edicion.devoluciones"
        etiqueta="Devoluciones (Q)"
        modo-de-entrada="decimal"
        ayuda="Déjelo vacío si no hubo."
        :error="errores.devoluciones"
      />
      <CampoInterruptor
        v-model="edicion.netaPorContrato"
        etiqueta="El contrato paga sobre ventas netas"
        descripcion="Sin eso no se restan las devoluciones."
      />
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoSelector
          v-model="edicion.deQueDias"
          etiqueta="¿De qué días es?"
          requerido
          :opciones="DIAS"
          :error="errores.deQueDias"
        />
        <CampoTexto
          v-if="edicion.deQueDias === 'mes'"
          v-model="edicion.ganadaEn"
          etiqueta="Mes en que se ganó"
          tipo="month"
          :error="errores.ganadaEn"
        />
        <CampoTexto
          v-model="edicion.diasTrabajados"
          etiqueta="Días trabajados en ese tiempo"
          modo-de-entrada="decimal"
          ayuda="Solo si no anota sus días: sirve para pagar el asueto de la comisión."
          :error="errores.diasTrabajados"
        />
        <CampoSelector v-model="edicion.por" etiqueta="Se gana" :opciones="MOMENTOS" :error="errores.por" />
      </div>
      <p v-if="porPagar !== null" class="text-sm font-medium" role="status">
        Se paga: {{ formatearMonto((porPagar / 100).toFixed(2)) }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-comision" :cargando="enviando">Anotar comisión</BotonBase>
    </template>
  </VentanaModal>
</template>
