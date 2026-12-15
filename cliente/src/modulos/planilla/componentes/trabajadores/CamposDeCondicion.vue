<script setup lang="ts">
import { computed, ref } from 'vue';
import { RotateCcw, SlidersHorizontal } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { textoDeLaJornada, textoDelSalario } from '../../composables/puestos/detalles-de-puesto';
import { NOMBRES_CORTOS_DE_TIPO_DE_PAGO } from '../../composables/puestos/opciones-de-puesto';
import type { EdicionDeCondicion } from '../../composables/trabajadores/edicion-de-condicion';
import { gruposParaLaLocalidad, opcionesActivas } from '../../composables/trabajadores/referencias-de-trabajadores';
import type { Concepto } from '../../servicios/conceptos.api';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import type { Puesto, TipoDePago } from '../../servicios/puestos.api';
import type { LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';
import AjustesDeCondicion from './AjustesDeCondicion.vue';

/**
 * La condición de pago: el puesto llena el pago, la jornada y los conceptos; la localidad y el grupo dicen dónde y cada
 * cuánto se le paga. Si la persona se aparta del puesto se marca «Ajustada» y se dice en qué.
 */
const props = defineProps<{
  errores: Record<string, string>;
  puestos: Puesto[];
  grupos: GrupoDePago[];
  localidades: LocalidadParaElegir[];
  catalogo: Concepto[];
  /** Qué listas puede ver el usuario: la que no puede ver no se ofrece. */
  puedeElegir: { puestos: boolean; grupos: boolean; localidades: boolean };
  puesto: Puesto | null;
  diferencias: string[];
  verMontos: boolean;
  /** Pide la fecha desde la que rige (al agregar una condición nueva a una persona que ya existe). */
  conFecha?: boolean;
}>();
const condicion = defineModel<EdicionDeCondicion>({ required: true });
const emit = defineEmits<{
  elegirPuesto: [puestoId: string | null];
  volverAlPuesto: [];
  cambiarTipo: [tipo: TipoDePago];
}>();

const ajustando = ref(false);
const opcionesDePuesto = computed(() => opcionesActivas(props.puestos, condicion.value.puestoId));
const opcionesDeLocalidad = computed(() => opcionesActivas(props.localidades, condicion.value.localidadId));
const opcionesDeGrupo = computed(() =>
  opcionesActivas(gruposParaLaLocalidad(props.grupos, condicion.value.localidadId), condicion.value.grupoDePagoId),
);
const resumen = computed(() => {
  if (!props.puesto) return '';
  const jornada = textoDeLaJornada(condicion.value);
  const pago = NOMBRES_CORTOS_DE_TIPO_DE_PAGO[condicion.value.tipoDePago];
  const salario = props.verMontos ? `, ${textoDelSalario(condicion.value)}` : '';
  return `${pago}${salario}; jornada ${jornada.toLowerCase()}; ${condicion.value.conceptos.length} conceptos.`;
});
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      :model-value="condicion.puestoId"
      etiqueta="Puesto"
      requerido
      :opciones="opcionesDePuesto"
      :deshabilitado="!props.puedeElegir.puestos"
      :error="errores.puestoId"
      @update:model-value="(id) => emit('elegirPuesto', id ?? null)"
    />
    <p v-if="!props.puedeElegir.puestos" class="text-sm text-red-700 dark:text-red-300" role="alert">
      No tiene permiso para ver los puestos, así que no puede elegir uno.
    </p>
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        v-model="condicion.localidadId"
        etiqueta="Localidad"
        requerido
        :opciones="opcionesDeLocalidad"
        :deshabilitado="!props.puedeElegir.localidades"
        :error="errores.localidadId"
      />
      <CampoSelector
        v-model="condicion.grupoDePagoId"
        etiqueta="Grupo de pago"
        requerido
        :opciones="opcionesDeGrupo"
        :deshabilitado="!props.puedeElegir.grupos"
        :error="errores.grupoDePagoId"
      />
    </div>
    <CampoTexto
      v-if="conFecha"
      v-model="condicion.vigenteDesde"
      etiqueta="Rige desde"
      tipo="date"
      requerido
      :error="errores.vigenteDesde"
    />

    <div v-if="puesto" class="rounded-xl bg-tierra-50 p-3 text-sm dark:bg-tierra-900/40" aria-live="polite">
      <div class="flex flex-wrap items-center gap-2">
        <p class="font-medium">Lo que se copia del puesto «{{ puesto.nombre }}»</p>
        <InsigniaBase v-if="diferencias.length" tono="trigo"
          >Ajustada: {{ diferencias.join(', ').toLowerCase() }}</InsigniaBase
        >
        <InsigniaBase v-else tono="campo">Igual al puesto</InsigniaBase>
      </div>
      <p class="mt-1 text-tierra-700 dark:text-tierra-200">{{ resumen }}</p>
      <div v-if="verMontos" class="mt-2 flex flex-wrap gap-2">
        <BotonBase variante="secundario" pequeno :icono="SlidersHorizontal" @click="ajustando = !ajustando">
          {{ ajustando ? 'Ocultar los ajustes' : 'Ajustar para esta persona' }}
        </BotonBase>
        <BotonBase
          v-if="diferencias.length"
          variante="fantasma"
          pequeno
          :icono="RotateCcw"
          @click="emit('volverAlPuesto')"
        >
          Volver a lo del puesto
        </BotonBase>
      </div>
      <p v-else class="mt-2 text-xs text-tierra-600 dark:text-tierra-300">
        Sin permiso para ver montos, la condición queda como la del puesto y no se puede ajustar.
      </p>
    </div>
    <AjustesDeCondicion
      v-if="puesto && verMontos && (ajustando || diferencias.length)"
      v-model="condicion"
      :errores="errores"
      :catalogo="catalogo"
      :de-sistema="puesto.conceptosDeSistema"
      @cambiar-tipo="(tipo) => emit('cambiarTipo', tipo)"
    />
  </div>
</template>
