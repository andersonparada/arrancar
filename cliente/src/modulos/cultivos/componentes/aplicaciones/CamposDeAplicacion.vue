<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { formatearCantidad, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { usarRegistroDeAplicacion } from '../../composables/aplicaciones/usar-registro-de-aplicacion';
import { hoyEnIso } from '../../composables/siembra/fechas';
import { OPCIONES_DE_UNIDAD } from '../../composables/superficie/unidades-de-superficie';
import InsumosDeAplicacion from './InsumosDeAplicacion.vue';

/** Los campos de una aplicación, en una columna y en el orden en que se piensan: ciclo, fecha, bodega, qué, insumos. */
const props = defineProps<{ registro: ReturnType<typeof usarRegistroDeAplicacion> }>();
const { edicion, errores } = props.registro;
const hoy = hoyEnIso();
const { m2, hectarea, manzana, cuerda } = OPCIONES_DE_UNIDAD;
const unidades = opcionesDeLista({ manzana, cuerda, hectarea, m2 }, false);
/** El área admite cuatro decimales (en manzanas u otra unidad se convierte a m²). */
const errorDeArea = (escrito: string) => errorDeCifra(escrito, 4);
const sinLabor = computed(() => !edicion.value.laborId);
</script>

<template>
  <div class="space-y-5">
    <CampoSelector
      v-model="edicion.cicloId"
      etiqueta="Ciclo"
      :opciones="registro.opcionesDeCiclos.value"
      :error="errores.cicloId"
      requerido
    />
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" :maximo="hoy" requerido :error="errores.fecha" />
    <CampoSelector
      v-model="edicion.bodegaId"
      etiqueta="Bodega de la que salen"
      :opciones="registro.opcionesDeBodegas.value"
      :error="errores.bodegaId"
      requerido
    />
    <p v-if="registro.avisoDeBodegas.value" class="-mt-3 text-sm text-red-700 dark:text-red-400" role="alert">
      {{ registro.avisoDeBodegas.value }}
    </p>
    <CampoSelector
      v-if="registro.puedeElegirLabor && registro.opcionesDeLabores.value.length > 1"
      v-model="edicion.laborId"
      etiqueta="Labor de la que salen (opcional)"
      :opciones="registro.opcionesDeLabores.value"
      :error="errores.laborId"
    />
    <CampoSelector
      v-if="sinLabor"
      v-model="edicion.tipoDeLaborId"
      etiqueta="Qué se aplica"
      :opciones="registro.opcionesDeTipos.value"
      requerido
    />
    <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">El costo se carga al rubro de esa labor.</p>
    <CampoSelector
      v-if="registro.opcionesDeParcelas.value.length > 2"
      v-model="edicion.parcelaId"
      etiqueta="Parcela"
      :opciones="registro.opcionesDeParcelas.value"
      :error="errores.parcelaId"
    />

    <fieldset class="grid grid-cols-2 gap-3">
      <legend class="mb-2 text-sm font-medium text-tierra-700 dark:text-tierra-200">Área tratada (opcional)</legend>
      <CampoTexto
        v-model="edicion.areaCifra"
        etiqueta="Cuánto"
        modo-de-entrada="decimal"
        :revisar="errorDeArea"
        :error="errores.areaTratadaM2"
      />
      <CampoSelector v-model="edicion.areaUnidad" etiqueta="En" :opciones="unidades" />
      <p v-if="registro.areaM2.value !== null" class="col-span-2 text-xs text-tierra-500" aria-live="polite">
        Son {{ formatearCantidad(registro.areaM2.value, 'm²', 2) }}.
      </p>
    </fieldset>

    <InsumosDeAplicacion
      v-model="edicion.renglones"
      :existencias="registro.existencias.value"
      :vistas="registro.vistas.value"
      :errores="errores"
      :hay-bodega="!!edicion.bodegaId"
      :hay-area="registro.areaM2.value !== null"
      @agregar="registro.agregarInsumo"
      @quitar="registro.quitarInsumo"
    />
    <p
      v-if="registro.carencia.value"
      class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      role="status"
    >
      No cosechar antes del {{ formatearFecha(registro.carencia.value) }} (según la ficha de los insumos).
    </p>

    <CampoTexto v-model="edicion.aplicador" etiqueta="Quién aplicó" :longitud-maxima="120" :error="errores.aplicador" />
    <details class="rounded-xl ring-1 ring-tierra-200 dark:ring-tierra-700">
      <summary
        class="min-h-12 cursor-pointer px-4 py-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
      >
        Más datos (responsable técnico, observaciones)
      </summary>
      <div class="space-y-4 border-t border-tierra-200 p-4 dark:border-tierra-700">
        <CampoTexto
          v-model="edicion.responsableTecnico"
          etiqueta="Responsable técnico"
          :longitud-maxima="120"
          :error="errores.responsableTecnico"
        />
        <CampoTexto
          v-model="edicion.observaciones"
          etiqueta="Observaciones"
          multilinea
          contar
          :longitud-maxima="300"
          :error="errores.observaciones"
        />
      </div>
    </details>
  </div>
</template>
