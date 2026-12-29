<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeCondicion } from '../../composables/trabajadores/edicion-de-condicion';
import {
  OPCIONES_DE_ACTIVIDAD,
  OPCIONES_DE_CLASE,
  OPCIONES_DE_DESTINO,
  OPCIONES_DE_JORNADA,
  OPCIONES_DE_TIPO_DE_PAGO,
  OPCIONES_DE_UNIDAD,
  opcionesEnSuOrden,
  opcionesPorNombre,
  unidadesDelTipoDePago,
  sinSalarioBase,
} from '../../composables/puestos/opciones-de-puesto';
import type { Concepto } from '../../servicios/conceptos.api';
import type { ConceptoDeSistemaDelPuesto, TipoDePago } from '../../servicios/puestos.api';
import EditorDeConceptosDelPuesto from '../puestos/EditorDeConceptosDelPuesto.vue';

/**
 * Lo que la persona cambia respecto del puesto. Solo lo ve quien tiene `planilla.montos.ver`: ajustar el pago, la
 * jornada o los conceptos cambia lo que cobra.
 */
const props = defineProps<{
  errores: Record<string, string>;
  catalogo: Concepto[];
  deSistema: ConceptoDeSistemaDelPuesto[];
}>();
const condicion = defineModel<EdicionDeCondicion>({ required: true });
defineEmits<{ cambiarTipo: [tipo: TipoDePago] }>();

const unidades = computed(() =>
  unidadesDelTipoDePago(condicion.value.tipoDePago).map((valor) => ({ valor, texto: OPCIONES_DE_UNIDAD[valor] })),
);
const conSalario = computed(() => !sinSalarioBase(condicion.value.tipoDePago));
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        :model-value="condicion.tipoDePago"
        etiqueta="Cómo se paga"
        requerido
        :opciones="opcionesPorNombre(OPCIONES_DE_TIPO_DE_PAGO)"
        :error="props.errores['ajustes.tipoDePago']"
        @update:model-value="(tipo) => $emit('cambiarTipo', tipo as TipoDePago)"
      />
      <CampoSelector
        v-model="condicion.jornada"
        etiqueta="Jornada"
        requerido
        :opciones="opcionesEnSuOrden(OPCIONES_DE_JORNADA)"
        :error="props.errores['ajustes.jornada']"
      />
    </div>
    <div v-if="conSalario" class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="condicion.salarioBase"
        etiqueta="Salario o jornal (Q)"
        modo-de-entrada="decimal"
        sin-correccion
        :error="props.errores['ajustes.salarioBase']"
      />
      <CampoSelector
        v-model="condicion.unidadDelSalario"
        etiqueta="Se paga"
        :opciones="unidades"
        :error="props.errores['ajustes.unidadDelSalario']"
      />
    </div>
    <p v-else class="text-xs text-tierra-600 dark:text-tierra-300">
      {{
        condicion.tipoDePago === 'destajo'
          ? 'El destajo no lleva salario: se paga por unidad con el concepto de destajo.'
          : 'Solo comisión: no lleva sueldo ni jornal; la comisión se anota en las novedades.'
      }}
    </p>
    <CampoTexto
      v-if="condicion.jornada === 'parcial'"
      v-model="condicion.horasSemanales"
      etiqueta="Horas a la semana"
      requerido
      modo-de-entrada="decimal"
      sin-correccion
      :error="props.errores['ajustes.horasSemanales']"
    />
    <div class="grid gap-4 sm:grid-cols-3">
      <CampoSelector
        v-model="condicion.actividad"
        etiqueta="Actividad"
        :opciones="opcionesPorNombre(OPCIONES_DE_ACTIVIDAD)"
        :error="props.errores['ajustes.actividad']"
      />
      <CampoSelector
        v-model="condicion.claseDeTrabajo"
        etiqueta="Clase de trabajo"
        :opciones="opcionesPorNombre(OPCIONES_DE_CLASE)"
        :error="props.errores['ajustes.claseDeTrabajo']"
      />
      <CampoSelector
        v-model="condicion.destinoDelCosto"
        etiqueta="Destino del costo"
        :opciones="opcionesPorNombre(OPCIONES_DE_DESTINO)"
        :error="props.errores['ajustes.destinoDelCosto']"
      />
    </div>
    <div>
      <h3 class="mb-2 text-sm font-medium">Conceptos de esta persona</h3>
      <EditorDeConceptosDelPuesto
        v-model="condicion.conceptos"
        :catalogo="catalogo"
        :de-sistema="deSistema"
        ver-montos
        de-condicion
        :actividad="condicion.actividad"
        :proponiendo="false"
        :errores="errores"
      />
    </div>
  </div>
</template>
