<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { EdicionDeContrato } from '../../composables/contratos/edicion-de-contrato';
import {
  elegirUnidad,
  opcionesConLaActual,
  proponerDesdeElArticulo,
} from '../../composables/contratos/especie-del-formulario';
import type { ReferenciasDeContrato } from '../../composables/contratos/usar-referencias-de-contrato';

/**
 * Lo propio de la renta que se paga con cosecha: la cantidad o el porcentaje y con qué producto. El producto y la unidad
 * de Inventarios solo se ofrecen si el módulo está activo y la empresa los pide; lo que el contrato ya tenía se manda igual.
 */
const props = defineProps<{ errores: Record<string, string>; referencias: ReferenciasDeContrato }>();
const edicion = defineModel<EdicionDeContrato>({ required: true });

const conInventarios = usarSesion().moduloActivo('inventarios');
const enCantidad = computed(() => edicion.value.formaDeRenta === 'especie_cantidad');
const hayArticulos = computed(() => conInventarios && props.referencias.articulos.length > 0);
const hayUnidades = computed(() => conInventarios && props.referencias.unidades.length > 0);
const articulos = computed(() => opcionesConLaActual(props.referencias.articulos, props.referencias.articuloActual));
const unidades = computed(() => opcionesConLaActual(props.referencias.unidades, props.referencias.unidadActual));
/** Con una unidad de Inventarios el texto lo pone ella. */
const unidadFija = computed(() => edicion.value.unidadDeEspecieId !== null);

function alElegirArticulo(articuloId: string | number | null | undefined): void {
  const anterior = edicion.value.articuloId;
  edicion.value.articuloId = articuloId ? String(articuloId) : null;
  proponerDesdeElArticulo(edicion.value, anterior, props.referencias);
}

function alElegirUnidad(unidadId: string | number | null | undefined): void {
  edicion.value.unidadDeEspecieId = unidadId ? String(unidadId) : null;
  elegirUnidad(edicion.value, props.referencias.unidades);
}
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-if="hayArticulos"
      :model-value="edicion.articuloId"
      etiqueta="Producto de Inventarios con el que se paga"
      :opciones="articulos"
      :ayuda="enCantidad ? undefined : 'Si no elige, la renta se calcula con el producto principal de cada ciclo.'"
      :error="errores.articuloId"
      @update:model-value="alElegirArticulo"
    />
    <div v-if="enCantidad" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.cantidadPorPeriodo"
        etiqueta="Cantidad por período"
        tipo="number"
        paso="0.001"
        requerido
        :error="errores.cantidadPorPeriodo"
      />
      <CampoSelector
        v-if="hayUnidades"
        :model-value="edicion.unidadDeEspecieId"
        etiqueta="Unidad de Inventarios"
        :opciones="unidades"
        :ayuda="unidadFija ? undefined : 'Sin elegirla, escriba la unidad abajo.'"
        :error="errores.unidadDeEspecieId"
        @update:model-value="alElegirUnidad"
      />
      <CampoTexto
        v-if="!hayUnidades || !unidadFija"
        v-model="edicion.unidadDeEspecie"
        etiqueta="Unidad (quintales, cargas, arrobas)"
        requerido
        :deshabilitado="unidadFija"
        :ayuda="unidadFija ? 'Es la unidad que el contrato ya tiene.' : undefined"
        :longitud-maxima="30"
        :error="errores.unidadDeEspecie"
      />
    </div>
    <CampoTexto
      v-else
      v-model="edicion.porcentajeDeCosecha"
      etiqueta="Porcentaje de la cosecha (la medianía es 50)"
      tipo="number"
      paso="0.01"
      requerido
      :error="errores.porcentajeDeCosecha"
    />
    <CampoTexto
      v-model="edicion.producto"
      etiqueta="Producto como lo dice el contrato (maíz, café pergamino)"
      requerido
      :longitud-maxima="80"
      :error="errores.producto"
    />
  </div>
</template>
