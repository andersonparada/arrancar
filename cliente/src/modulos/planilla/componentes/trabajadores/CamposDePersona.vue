<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { usarGeografia } from '@/modulos/core/composables/usar-geografia';
import {
  pideDeclaracionDeMayoria,
  type EdicionDeTrabajador,
} from '../../composables/trabajadores/edicion-de-trabajador';
import {
  OPCIONES_DE_ESTADO_CIVIL,
  OPCIONES_DE_SEXO,
  opcionesPorTexto,
} from '../../composables/trabajadores/opciones-de-trabajador';
import CamposDeVecindad from './CamposDeVecindad.vue';
import SelectorDePersona from './SelectorDePersona.vue';

/**
 * Los datos personales. Al registrar se elige a la persona en Terceros (si no está, se registra allí o con el alta
 * rápida); al editar se ve su nombre y no se cambia.
 */
const props = defineProps<{ errores: Record<string, string>; nombre?: string; puedeBuscar: boolean }>();
const trabajador = defineModel<EdicionDeTrabajador>({ required: true });

const { departamentos, municipios } = usarGeografia(trabajador);
const hoy = new Date().toISOString().slice(0, 10);
const sinFecha = computed(() => pideDeclaracionDeMayoria(trabajador.value));
const sexos = opcionesPorTexto(OPCIONES_DE_SEXO);
const estados = [{ valor: null, texto: 'Sin dato' }, ...opcionesPorTexto(OPCIONES_DE_ESTADO_CIVIL)];
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-if="props.nombre" :model-value="props.nombre" etiqueta="Persona" solo-lectura />
    <SelectorDePersona v-else-if="puedeBuscar" v-model="trabajador.terceroId" :error="errores.terceroId" />
    <p v-else class="text-sm text-red-700 dark:text-red-300" role="alert">
      No tiene permiso para ver Clientes, así que no puede elegir a la persona. Use el alta rápida o pida el permiso.
    </p>

    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="trabajador.codigo"
        etiqueta="Código interno"
        sin-correccion
        ayuda="Si lo deja vacío el sistema le pone el siguiente número."
        :error="errores.codigo"
      />
      <CampoSelector v-model="trabajador.sexo" etiqueta="Sexo" requerido :opciones="sexos" :error="errores.sexo" />
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="trabajador.fechaDeNacimiento"
        etiqueta="Fecha de nacimiento"
        tipo="date"
        :maximo="hoy"
        :error="errores.fechaDeNacimiento"
      />
      <CampoSelector
        v-model="trabajador.estadoCivil"
        etiqueta="Estado civil"
        :opciones="estados"
        :error="errores.estadoCivil"
      />
    </div>
    <CampoInterruptor
      v-if="sinFecha && !props.nombre"
      v-model="trabajador.declaraMayoriaDeEdad"
      etiqueta="Declaro que es mayor de edad"
      descripcion="Solo si no se sabe su fecha de nacimiento. Queda a nombre de quien la marca."
    />

    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="trabajador.hijos"
        etiqueta="Número de hijos"
        tipo="number"
        modo-de-entrada="numeric"
        :error="errores.hijos"
      />
      <CampoInterruptor
        v-if="trabajador.sexo === 'F'"
        v-model="trabajador.esMadre"
        etiqueta="Madre trabajadora"
        descripcion="Tiene el asueto del 10 de mayo y protección al terminar su relación."
      />
    </div>

    <CamposDeVecindad v-model="trabajador" :errores="errores" :departamentos="departamentos" :municipios="municipios" />
  </div>
</template>
