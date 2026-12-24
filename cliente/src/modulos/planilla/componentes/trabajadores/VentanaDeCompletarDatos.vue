<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { usarGeografia } from '@/modulos/core/composables/usar-geografia';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionParaCompletar } from '../../composables/trabajadores/edicion-de-cambios-de-ficha';
import {
  OPCIONES_DE_ESTADO_CIVIL,
  OPCIONES_DE_SEXO,
  opcionesPorTexto,
} from '../../composables/trabajadores/opciones-de-trabajador';
import CamposDeVecindad from './CamposDeVecindad.vue';

/** Completar lo que faltó al dar de alta (sexo, fecha de nacimiento, estado civil, vecindad, número de afiliación). */
defineProps<{ errores: Record<string, string>; enviando: boolean; afiliado: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionParaCompletar>({ required: true });

const { departamentos, municipios } = usarGeografia(edicion);
const hoy = new Date().toISOString().slice(0, 10);
const sexos = opcionesPorTexto(OPCIONES_DE_SEXO);
const estados = [{ valor: null, texto: 'Sin dato' }, ...opcionesPorTexto(OPCIONES_DE_ESTADO_CIVIL)];
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Completar datos" ancha @cerrar="emit('cerrar')">
    <form id="form-completar" class="space-y-4" @submit.prevent="emit('guardar')">
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoSelector v-model="edicion.sexo" etiqueta="Sexo" :opciones="sexos" :error="errores.sexo" />
        <CampoTexto
          v-model="edicion.fechaDeNacimiento"
          etiqueta="Fecha de nacimiento"
          tipo="date"
          :maximo="hoy"
          :error="errores.fechaDeNacimiento"
        />
        <CampoSelector
          v-model="edicion.estadoCivil"
          etiqueta="Estado civil"
          :opciones="estados"
          :error="errores.estadoCivil"
        />
        <CampoTexto
          v-model="edicion.hijos"
          etiqueta="Número de hijos"
          tipo="number"
          modo-de-entrada="numeric"
          :error="errores.hijos"
        />
      </div>
      <CamposDeVecindad v-model="edicion" :errores="errores" :departamentos="departamentos" :municipios="municipios" />
      <CampoTexto
        v-if="afiliado"
        v-model="edicion.numeroDeAfiliacion"
        etiqueta="Número de afiliación al IGSS"
        sin-correccion
        :error="errores.numeroDeAfiliacion"
      />
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        El DPI se completa en Clientes, en la ficha de la persona. Cuando todo esté completo, la marca de datos
        incompletos se quita sola.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-completar" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
