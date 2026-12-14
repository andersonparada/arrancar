<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeAltaRapida } from '../../composables/trabajadores/edicion-de-alta-rapida';
import { gruposParaLaLocalidad, opcionesActivas } from '../../composables/trabajadores/referencias-de-trabajadores';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import type { Puesto } from '../../servicios/puestos.api';
import type { LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';
import type { TipoDeContrato } from '../../servicios/trabajadores.api';

/** Lo que vale para todo el lote: el puesto (de él sale el pago y el contrato), la localidad, el grupo y la fecha de inicio. */
const props = defineProps<{
  errores: Record<string, string>;
  puestos: Puesto[];
  grupos: GrupoDePago[];
  localidades: LocalidadParaElegir[];
  contrato: TipoDeContrato;
}>();
const lote = defineModel<EdicionDeAltaRapida>({ required: true });
defineEmits<{ elegirPuesto: [puestoId: string | null] }>();

const aPlazo = computed(() => props.contrato !== 'indefinido');
const opcionesDeGrupo = computed(() =>
  opcionesActivas(gruposParaLaLocalidad(props.grupos, lote.value.localidadId), lote.value.grupoDePagoId),
);
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        :model-value="lote.puestoId"
        etiqueta="Puesto"
        requerido
        :opciones="opcionesActivas(puestos, lote.puestoId)"
        :error="errores.puestoId"
        @update:model-value="(id) => $emit('elegirPuesto', id ?? null)"
      />
      <CampoTexto
        v-model="lote.fechaDeInicio"
        etiqueta="Empiezan a trabajar"
        tipo="date"
        requerido
        :error="errores.fechaDeInicio"
      />
      <CampoSelector
        v-model="lote.localidadId"
        etiqueta="Localidad"
        requerido
        :opciones="opcionesActivas(localidades, lote.localidadId)"
        :error="errores.localidadId"
      />
      <CampoSelector
        v-model="lote.grupoDePagoId"
        etiqueta="Grupo de pago"
        requerido
        :opciones="opcionesDeGrupo"
        :error="errores.grupoDePagoId"
      />
    </div>
    <div v-if="aPlazo" class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="lote.fechaDeFinEstimada"
        etiqueta="Fecha estimada de fin"
        tipo="date"
        ayuda="El puesto es de temporada: el contrato es temporal. Según la configuración de la empresa se pide la fecha de fin o el hecho que le pone fin."
        :error="errores.fechaDeFinEstimada"
      />
      <CampoTexto
        v-model="lote.descripcionDelHecho"
        etiqueta="Qué hecho le pone fin"
        ayuda="Si la empresa hace los contratos temporales por hecho, es obligatorio."
        placeholder="Fin de la cosecha de tabaco 2026"
        :error="errores.descripcionDelHecho"
      />
    </div>
  </div>
</template>
