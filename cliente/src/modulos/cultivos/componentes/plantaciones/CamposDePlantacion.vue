<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDePlantacion } from '../../composables/plantaciones/edicion-de-plantacion';
import type { AjustesDeSuperficie } from '../../composables/superficie/unidades-de-superficie';
import type { ParcelaParaSembrar } from '../../servicios/referencias-de-siembra.api';
import ParcelasSembradas from '../siembra/ParcelasSembradas.vue';

/**
 * Los campos de la plantación; los usan el alta y la edición, así se ven igual. Al registrar se elige todo y se abre
 * su ciclo de formación; al editar solo cambian la variedad, las plantas, el distanciamiento y las observaciones.
 */
defineProps<{
  errores: Record<string, string>;
  opciones: Record<'localidades' | 'cultivos' | 'variedades', OpcionDeRegistro[]>;
  nombres: { localidad: string; cultivo: string };
  parcelas: ParcelaParaSembrar[];
  ajustes: AjustesDeSuperficie;
  mostrar: (metrosCuadrados: string | null) => string;
}>();
const edicion = defineModel<EdicionDePlantacion>({ required: true });
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-4" aria-labelledby="plantacion-identidad">
      <h2 id="plantacion-identidad" class="text-base font-semibold">La plantación</h2>
      <template v-if="edicion.id">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoTexto :model-value="edicion.codigo" etiqueta="Código" solo-lectura />
          <CampoTexto :model-value="nombres.localidad" etiqueta="Localidad" solo-lectura />
          <CampoTexto :model-value="nombres.cultivo" etiqueta="Cultivo" solo-lectura />
          <CampoTexto :model-value="edicion.fechaDeSiembra" etiqueta="Fecha de siembra" tipo="date" solo-lectura />
        </div>
        <p class="text-xs text-tierra-500">
          El código, la localidad, el cultivo, la fecha y las parcelas no se cambian: de ahí cuelgan sus costos.
        </p>
      </template>
      <template v-else>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoSelector
            v-model="edicion.localidadId"
            etiqueta="Localidad"
            :opciones="opciones.localidades"
            requerido
            :error="errores.localidadId"
          />
          <CampoSelector
            v-model="edicion.cultivoId"
            etiqueta="Cultivo"
            :opciones="opciones.cultivos"
            requerido
            :error="errores.cultivoId"
          />
          <CampoTexto
            v-model="edicion.codigo"
            etiqueta="Código"
            requerido
            sin-correccion
            :longitud-maxima="20"
            ayuda="Letras, números y guiones; no se repite en la empresa."
            :error="errores.codigo"
          />
          <CampoTexto
            v-model="edicion.fechaDeSiembra"
            etiqueta="Fecha de siembra"
            tipo="date"
            requerido
            :error="errores.fechaDeSiembra"
          />
        </div>
      </template>
      <CampoSelector
        v-model="edicion.variedadId"
        etiqueta="Variedad"
        :opciones="opciones.variedades"
        :deshabilitado="!edicion.cultivoId"
        :error="errores.variedadId"
      />
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoNumero
          v-model="edicion.plantas"
          etiqueta="Número de plantas"
          modo-de-entrada="numeric"
          :error="errores.plantas"
        />
        <CampoTexto
          v-model="edicion.distanciamiento"
          etiqueta="Distanciamiento"
          placeholder="2 × 1 m"
          :longitud-maxima="40"
          :error="errores.distanciamiento"
        />
      </div>
      <CampoTexto
        v-if="!edicion.id"
        v-model="edicion.nombreDelCicloDeFormacion"
        etiqueta="Nombre del ciclo de formación (opcional)"
        :longitud-maxima="120"
        ayuda="Al registrar la plantación se abre su ciclo de formación. Sin nombre se llama «Formación» con el código."
        :error="errores.nombreDelCicloDeFormacion"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones (opcional)"
        multilinea
        contar
        :longitud-maxima="500"
        :error="errores.observaciones"
      />
    </section>

    <section v-if="!edicion.id" class="space-y-4" aria-labelledby="plantacion-parcelas">
      <h2 id="plantacion-parcelas" class="text-base font-semibold">Dónde se siembra</h2>
      <ParcelasSembradas
        v-model="edicion.parcelas"
        :parcelas="parcelas"
        :ajustes="ajustes"
        :errores="errores"
        :mostrar="mostrar"
        :sin-localidad="!edicion.localidadId"
      />
    </section>
  </div>
</template>
