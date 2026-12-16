<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { GRUPOS_DE_CAMPOS } from '../../composables/saldos-iniciales/campos-de-saldo';
import type { EdicionDeSaldo } from '../../composables/saldos-iniciales/edicion-de-saldo';
import {
  avisosDePendienteEnCero,
  pendienteEnCero,
  type PrestacionConPendiente,
} from '../../composables/saldos-iniciales/pendientes-en-cero';

const CONFIRMACIONES: { prestacion: PrestacionConPendiente; etiqueta: string; clave: string }[] = [
  {
    prestacion: 'aguinaldo',
    etiqueta: 'Pendiente del aguinaldo del período anterior: Q0.00, pagado en su totalidad',
    clave: 'aguinaldoPendienteEnCeroConfirmado',
  },
  {
    prestacion: 'bono14',
    etiqueta: 'Pendiente del Bono 14 del período anterior: Q0.00, pagado en su totalidad',
    clave: 'bono14PendienteEnCeroConfirmado',
  },
];

/** Los campos del saldo inicial de una persona: quién es y sus montos agrupados. Un monto vacío vale cero. */
defineProps<{ errores: Record<string, string>; opcionesDePersonas: OpcionDeRegistro[] }>();
const edicion = defineModel<EdicionDeSaldo>({ required: true });
</script>

<template>
  <div class="space-y-5">
    <p v-if="edicion.id" class="text-sm font-semibold">{{ edicion.trabajadorNombre }}</p>
    <CampoSelector
      v-else
      v-model="edicion.trabajadorId"
      etiqueta="Persona"
      :opciones="opcionesDePersonas"
      requerido
      :error="errores.trabajadorId"
    />
    <fieldset v-for="grupo in GRUPOS_DE_CAMPOS" :key="grupo.titulo" class="space-y-3">
      <legend class="text-sm font-semibold">{{ grupo.titulo }}</legend>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">{{ grupo.descripcion }}</p>
      <div class="grid gap-3 sm:grid-cols-2">
        <CampoTexto
          v-for="campo in grupo.campos"
          :key="campo.clave"
          v-model="edicion.montos[campo.clave]"
          :etiqueta="campo.etiqueta"
          modo-de-entrada="decimal"
          placeholder="0.00"
          :ayuda="campo.ayuda"
          :error="errores[campo.clave]"
        />
      </div>
    </fieldset>
    <fieldset v-if="CONFIRMACIONES.some(({ prestacion }) => pendienteEnCero(edicion, prestacion))" class="space-y-3">
      <legend class="text-sm font-semibold">Confirmar lo pendiente en Q0</legend>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        Si queda en Q0, el finiquito no volverá a pagar ese período. Confirme que ya se pagó en su totalidad.
      </p>
      <template v-for="confirmacion in CONFIRMACIONES" :key="confirmacion.clave">
        <div v-if="pendienteEnCero(edicion, confirmacion.prestacion)">
          <CampoInterruptor
            v-model="edicion.confirmaciones[confirmacion.prestacion]"
            :etiqueta="confirmacion.etiqueta"
          />
          <p v-if="errores[confirmacion.clave]" class="mt-1 text-sm text-red-700 dark:text-red-400" role="alert">
            {{ errores[confirmacion.clave] }}
          </p>
        </div>
      </template>
      <p
        v-for="aviso in avisosDePendienteEnCero(edicion)"
        :key="aviso"
        class="text-xs text-trigo-700 dark:text-trigo-300"
        role="status"
      >
        {{ aviso }}
      </p>
    </fieldset>
  </div>
</template>
