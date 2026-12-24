<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  montoSeCalcula,
  montoVistaPrevia,
  elegirTipoDeLabor,
  type EdicionDeRenglon,
} from '../../composables/presupuesto/edicion-de-presupuesto';
import type { Rubro } from '../../servicios/rubros.api';
import type { TipoDeLabor } from '../../servicios/tipos-de-labor.api';

/** Anotar o editar un renglón del presupuesto: qué se gastará, en qué mes y cuánto. */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  rubros: Rubro[];
  tiposDeLabor: TipoDeLabor[];
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeRenglon>({ required: true });

const opcionesDeRubros = computed(() =>
  opcionesDeRegistros(
    [...props.rubros].filter(({ activo, id }) => activo || id === edicion.value.rubroId).sort(porNombre),
    ({ nombre }) => nombre,
    true,
  ),
);
const opcionesDeTipos = computed(() =>
  opcionesDeRegistros(
    props.tiposDeLabor.filter(({ activo, id }) => activo || id === edicion.value.tipoDeLaborId).sort(porNombre),
    ({ nombre }) => nombre,
    false,
  ),
);
const calculado = computed(() => montoVistaPrevia(edicion.value.cantidad, edicion.value.costoUnitario));

function porNombre(a: { nombre: string }, b: { nombre: string }): number {
  return a.nombre.localeCompare(b.nombre, 'es');
}

/** Solo cuando el usuario elige una labor el renglón toma su rubro; abrir un renglón no cambia el que tenía. */
function alElegirLabor(tipoId: string | null | undefined): void {
  edicion.value = elegirTipoDeLabor(edicion.value, tipoId ?? null, props.tiposDeLabor);
}
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar renglón' : 'Nuevo renglón del presupuesto'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-renglon" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoSelector
        :model-value="edicion.tipoDeLaborId"
        etiqueta="Labor (opcional)"
        :opciones="opcionesDeTipos"
        :error="errores.tipoDeLaborId"
        @update:model-value="alElegirLabor"
      />
      <CampoSelector
        v-model="edicion.rubroId"
        etiqueta="Rubro"
        :opciones="opcionesDeRubros"
        requerido
        :error="errores.rubroId"
      />
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div class="sm:col-span-2">
          <CampoTexto
            v-model="edicion.concepto"
            etiqueta="Concepto"
            requerido
            :longitud-maxima="120"
            :error="errores.concepto"
          />
        </div>
        <CampoTexto v-model="edicion.mes" etiqueta="Mes" tipo="month" requerido :error="errores.mes" />
      </div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <CampoNumero v-model="edicion.cantidad" etiqueta="Cantidad" paso="any" :error="errores.cantidad" />
        <CampoTexto v-model="edicion.unidad" etiqueta="Unidad" :longitud-maxima="20" :error="errores.unidad" />
        <CampoNumero
          v-model="edicion.costoUnitario"
          etiqueta="Costo unitario"
          paso="any"
          :error="errores.costoUnitario"
        />
      </div>
      <p v-if="montoSeCalcula(edicion)" class="text-sm" aria-live="polite">
        Monto: <strong>{{ calculado ? formatearMonto(calculado) : 'revise la cantidad y el costo' }}</strong>
        (cantidad por costo unitario; lo calcula el sistema al guardar).
      </p>
      <CampoNumero
        v-else
        v-model="edicion.monto"
        etiqueta="Monto"
        paso="any"
        requerido
        ayuda="Escríbalo directo, o llene la cantidad y el costo unitario para que se calcule."
        :error="errores.monto"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-renglon" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
