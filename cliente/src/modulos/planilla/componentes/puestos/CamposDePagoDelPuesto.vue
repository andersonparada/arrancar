<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDePuesto } from '../../composables/puestos/edicion-de-puesto';
import {
  OPCIONES_DE_JORNADA,
  OPCIONES_DE_PERIODICIDAD,
  OPCIONES_DE_TIPO_DE_PAGO,
  OPCIONES_DE_UNIDAD,
  opcionesEnSuOrden,
  opcionesPorNombre,
  sinSalarioBase,
  unidadesDelTipoDePago,
} from '../../composables/puestos/opciones-de-puesto';
import type { TipoDePago } from '../../servicios/puestos.api';

/** Cómo se paga el puesto. Sin `planilla.montos.ver` no se piden ni se ven el salario ni la unidad. */
const props = defineProps<{ errores: Record<string, string>; verMontos: boolean }>();
const edicion = defineModel<EdicionDePuesto>({ required: true });
defineEmits<{ cambiarTipo: [tipo: TipoDePago] }>();

const unidades = computed(() =>
  unidadesDelTipoDePago(edicion.value.tipoDePago).map((unidad) => ({
    valor: unidad,
    texto: OPCIONES_DE_UNIDAD[unidad],
  })),
);
const conSalario = computed(() => props.verMontos && !sinSalarioBase(edicion.value.tipoDePago));
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        :model-value="edicion.tipoDePago"
        etiqueta="Cómo se paga"
        requerido
        :opciones="opcionesPorNombre(OPCIONES_DE_TIPO_DE_PAGO)"
        :error="errores.tipoDePago"
        @update:model-value="(tipo) => $emit('cambiarTipo', tipo as TipoDePago)"
      />
      <CampoSelector
        v-model="edicion.periodicidad"
        etiqueta="Cada cuánto se paga"
        requerido
        :opciones="opcionesEnSuOrden(OPCIONES_DE_PERIODICIDAD)"
        :error="errores.periodicidad"
      />
    </div>

    <div v-if="conSalario" class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.salarioBase"
        etiqueta="Salario o jornal (Q)"
        modo-de-entrada="decimal"
        sin-correccion
        ayuda="Opcional. Para un puesto confidencial (un gerente) déjelo vacío y póngalo en la condición de la persona."
        :error="errores.salarioBase"
      />
      <CampoSelector
        v-model="edicion.unidadDelSalario"
        etiqueta="Se paga"
        :opciones="unidades"
        :error="errores.unidadDelSalario"
      />
    </div>
    <p v-if="conSalario && edicion.tipoDePago === 'sueldo'" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Con un sueldo por mes o quincena, el salario ya incluye el séptimo día y los asuetos. Con un sueldo por semana
      incluye el séptimo, pero los asuetos se pagan aparte: no los sume al sueldo. Si además gana comisión, el asueto
      sobre ella se paga solo si la empresa lo enciende en la configuración de Planilla.
    </p>
    <p v-else-if="edicion.tipoDePago === 'destajo'" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      El destajo no lleva salario: se paga por unidad con el concepto de destajo.
    </p>
    <p v-else-if="edicion.tipoDePago === 'comision'" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Sin sueldo ni jornal: la comisión se anota en las novedades de cada planilla. El sistema le agrega el pago del día
      de descanso y, si no llega, lo que falte para el salario mínimo. También le paga aparte el asueto.
    </p>
    <p v-else-if="!verMontos" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      No tiene permiso para ver montos: el salario y los valores del puesto se conservan como están.
    </p>

    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        v-model="edicion.jornada"
        etiqueta="Jornada"
        requerido
        :opciones="opcionesEnSuOrden(OPCIONES_DE_JORNADA)"
        :error="errores.jornada"
      />
      <CampoTexto
        v-if="edicion.jornada === 'parcial'"
        v-model="edicion.horasSemanales"
        etiqueta="Horas a la semana"
        requerido
        modo-de-entrada="decimal"
        sin-correccion
        ayuda="Más de 0 y menos de 48."
        :error="errores.horasSemanales"
      />
    </div>
  </div>
</template>
