<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { Departamento, Municipio } from '@/modulos/core/servicios/geografia.api';
import { errorDeLaPersona, type PersonaEnEdicion } from '../../composables/trabajadores/edicion-de-alta-rapida';
import { OPCIONES_DE_SEXO, opcionesPorTexto } from '../../composables/trabajadores/opciones-de-trabajador';
import CamposDeVecindad from './CamposDeVecindad.vue';

/**
 * Una persona del lote: nombre, sexo y vecindad. Con DPI se reutiliza a la persona si ya existe en Terceros; sin DPI
 * queda con datos incompletos. Si no se sabe su fecha de nacimiento, se declara que es mayor de edad.
 */
const props = defineProps<{
  numero: number;
  /** Con nombre ya escrito, la ficha se llama así en vez de «Persona N». */
  titulo?: string;
  posicion: number;
  errores: Record<string, string>;
  departamentos: Departamento[];
  municipios: Municipio[];
}>();
const persona = defineModel<PersonaEnEdicion>({ required: true });
defineEmits<{ quitar: [] }>();

const sexos = opcionesPorTexto(OPCIONES_DE_SEXO);
const hoy = new Date().toISOString().slice(0, 10);
const error = (campo: string): string | undefined => errorDeLaPersona(props.errores, props.posicion, campo);
const erroresDeVecindad = (): Record<string, string> => ({
  vecindadDepartamentoCodigo: error('vecindadDepartamentoCodigo') ?? '',
  vecindadMunicipioCodigo: error('vecindadMunicipioCodigo') ?? '',
});
</script>

<template>
  <fieldset class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
    <legend class="sr-only">{{ titulo ?? `Persona ${numero}` }}</legend>
    <div class="flex items-center justify-between gap-2">
      <p class="text-sm font-semibold">{{ titulo ?? `Persona ${numero}` }}</p>
      <BotonBase
        variante="fantasma"
        pequeno
        :icono="Trash2"
        :aria-label="`Quitar a ${titulo ?? `la persona ${numero}`}`"
        @click="$emit('quitar')"
      />
    </div>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto v-model="persona.nombres" etiqueta="Nombres" requerido :error="error('nombres')" />
      <CampoTexto v-model="persona.apellidos" etiqueta="Apellidos" requerido :error="error('apellidos')" />
    </div>
    <div class="grid gap-3 sm:grid-cols-3">
      <CampoSelector v-model="persona.sexo" etiqueta="Sexo" requerido :opciones="sexos" :error="error('sexo')" />
      <CampoTexto
        v-model="persona.dpi"
        etiqueta="DPI (opcional)"
        modo-de-entrada="numeric"
        sin-correccion
        ayuda="Con DPI, si la empresa está inscrita, entra al IGSS como «en trámite». Sin DPI queda pendiente."
        :error="error('dpi')"
      />
      <CampoTexto v-model="persona.nit" etiqueta="NIT (opcional)" sin-correccion :error="error('nit')" />
    </div>
    <CamposDeVecindad
      v-model="persona"
      compacto
      :errores="erroresDeVecindad()"
      :departamentos="departamentos"
      :municipios="municipios"
    />
    <div class="grid gap-3 sm:grid-cols-2 sm:items-start">
      <CampoTexto
        v-model="persona.fechaDeNacimiento"
        etiqueta="Fecha de nacimiento"
        tipo="date"
        :maximo="hoy"
        :error="error('fechaDeNacimiento')"
      />
      <CampoInterruptor
        v-if="!persona.fechaDeNacimiento"
        v-model="persona.declaraMayoriaDeEdad"
        etiqueta="Declaro que es mayor de edad"
        descripcion="Si no se sabe su fecha de nacimiento. Queda a su nombre."
      />
    </div>
    <p
      v-if="error('declaraMayoriaDeEdad')"
      class="text-sm text-red-700 dark:text-red-400"
      role="alert"
      tabindex="-1"
      data-error-de-casilla
    >
      {{ error('declaraMayoriaDeEdad') }}
    </p>
    <CampoInterruptor v-if="persona.sexo === 'F'" v-model="persona.esMadre" etiqueta="Madre trabajadora" />
  </fieldset>
</template>
