<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { Concepto } from '../../servicios/conceptos.api';
import type { Trabajador } from '../../servicios/trabajadores.api';
import type { EdicionDePago } from '../../composables/novedades/edicion-de-pago-de-prestacion';
import type { AvisoDelPeriodo } from '../../composables/novedades/periodo-de-prestacion';

/**
 * Registrar el pago de aguinaldo o de Bono 14 de una persona como novedad de monto: dice de qué período es. La pantalla
 * propone el período según la fecha y se puede cambiar; los avisos no impiden guardar.
 */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  personas: Trabajador[];
  conceptos: Concepto[];
  avisos: AvisoDelPeriodo[];
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePago>({ required: true });
const personas = () => props.personas.map((p) => ({ valor: p.id, texto: p.nombre }));
const conceptos = () => props.conceptos.map((c) => ({ valor: c.id, texto: c.nombre }));
const alCambiarElPeriodo = (valor: string | number | null | undefined) => {
  const periodo = String(valor ?? '');
  edicion.value = { ...edicion.value, periodo, periodoCambiadoAMano: true };
};
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Pago de aguinaldo o Bono 14" @cerrar="emit('cerrar')">
    <form id="form-pago-de-prestacion" class="space-y-4" @submit.prevent="emit('guardar')">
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
        v-model="edicion.monto"
        etiqueta="Monto (Q)"
        requerido
        modo-de-entrada="decimal"
        :error="errores.monto"
      />
      <CampoTexto
        :model-value="edicion.periodo"
        etiqueta="Período de la prestación (primer día)"
        tipo="date"
        requerido
        :error="errores.periodoDePrestacion"
        ayuda="El 1 de diciembre o el 1 de julio en que empezó el período. Se propone según la fecha; cámbielo si paga otro."
        @update:model-value="alCambiarElPeriodo"
      />
      <ul v-if="avisos.length" class="space-y-2" role="status">
        <li
          v-for="aviso in avisos"
          :key="aviso.codigo"
          class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
        >
          {{ aviso.texto }}
        </li>
      </ul>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-pago-de-prestacion" :cargando="enviando">Registrar pago</BotonBase>
    </template>
  </VentanaModal>
</template>
