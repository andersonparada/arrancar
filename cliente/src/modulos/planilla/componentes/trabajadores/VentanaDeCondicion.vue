<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeCondicion } from '../../composables/trabajadores/edicion-de-condicion';
import type { Concepto } from '../../servicios/conceptos.api';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import type { Puesto, TipoDePago } from '../../servicios/puestos.api';
import type { LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';
import CamposDeCondicion from './CamposDeCondicion.vue';

/**
 * Agregar una condición nueva desde una fecha, o corregir la última. Una condición nueva cierra la anterior el día
 * antes; corregir cambia la última sin mover su fecha.
 */
defineProps<{
  abierta: boolean;
  esCorreccion: boolean;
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
const condicion = defineModel<EdicionDeCondicion>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="abierta"
    :titulo="esCorreccion ? 'Corregir la condición' : 'Nueva condición'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-condicion" @submit.prevent="emit('guardar')">
      <p class="mb-4 text-sm text-tierra-700 dark:text-tierra-200">
        {{
          esCorreccion
            ? 'Corregir cambia la condición tal como quedó, sin mover su fecha. Solo se puede si todavía no tiene recibos.'
            : 'La condición nueva rige desde la fecha que elija y la anterior termina el día antes. Parte de lo que tiene hoy.'
        }}
      </p>
      <CamposDeCondicion
        v-model="condicion"
        :errores="errores"
        :puestos="puestos"
        :grupos="grupos"
        :localidades="localidades"
        :catalogo="catalogo"
        :puede-elegir="puedeElegir"
        :puesto="puesto"
        :diferencias="diferencias"
        :ver-montos="verMontos"
        :con-fecha="!esCorreccion"
        @elegir-puesto="(id) => emit('elegirPuesto', id)"
        @volver-al-puesto="emit('volverAlPuesto')"
        @cambiar-tipo="(tipo) => emit('cambiarTipo', tipo)"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-condicion" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
