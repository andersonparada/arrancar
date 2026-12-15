<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeCondicion } from '../../composables/trabajadores/edicion-de-condicion';
import type { EdicionDeRelacion } from '../../composables/trabajadores/edicion-de-relacion';
import type { Concepto } from '../../servicios/conceptos.api';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import type { Puesto, TipoDePago } from '../../servicios/puestos.api';
import type { LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';
import { erroresDeSeccion } from '../../composables/trabajadores/errores-por-seccion';
import CamposDeCondicion from './CamposDeCondicion.vue';
import CamposDeRelacion from './CamposDeRelacion.vue';

/** Volver a contratar a la persona: una relación nueva (con su propia antigüedad) y su primera condición. */
defineProps<{
  abierta: boolean;
  errores: Record<string, string>;
  enviando: boolean;
  puestos: Puesto[];
  grupos: GrupoDePago[];
  localidades: LocalidadParaElegir[];
  catalogo: Concepto[];
  puedeElegir: { puestos: boolean; grupos: boolean; localidades: boolean };
  puesto: Puesto | null;
  diferencias: string[];
  verMontos: boolean;
}>();
const emit = defineEmits<{
  cerrar: [];
  guardar: [];
  elegirPuesto: [puestoId: string | null];
  volverAlPuesto: [];
  cambiarTipo: [tipo: TipoDePago];
}>();
const relacion = defineModel<EdicionDeRelacion>('relacion', { required: true });
const condicion = defineModel<EdicionDeCondicion>('condicion', { required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Reingreso" ancha @cerrar="emit('cerrar')">
    <form id="form-reingreso" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Reingresar es una relación nueva. El sistema propone la antigüedad (para vacaciones e indemnización) y la ficha
        avisa si conviene revisarla. La ventana parte del contrato y la condición anteriores.
      </p>
      <h3 class="text-base font-semibold">Contrato</h3>
      <CamposDeRelacion v-model="relacion" :errores="erroresDeSeccion(errores, 'relacion')" />
      <h3 class="text-base font-semibold">Cómo y dónde se le paga</h3>
      <CamposDeCondicion
        v-model="condicion"
        :errores="erroresDeSeccion(errores, 'condicion')"
        :puestos="puestos"
        :grupos="grupos"
        :localidades="localidades"
        :catalogo="catalogo"
        :puede-elegir="puedeElegir"
        :puesto="puesto"
        :diferencias="diferencias"
        :ver-montos="verMontos"
        @elegir-puesto="(id) => emit('elegirPuesto', id)"
        @volver-al-puesto="emit('volverAlPuesto')"
        @cambiar-tipo="(tipo) => emit('cambiarTipo', tipo)"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-reingreso" :cargando="enviando">Registrar reingreso</BotonBase>
    </template>
  </VentanaModal>
</template>
