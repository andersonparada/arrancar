<script setup lang="ts">
import { useId } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  RESPUESTAS_DE_LA_CAJA,
  type EdicionDeAnulacionPorError,
} from '../../composables/descuentos/anulacion-por-error';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import ElegirConstancia from './ElegirConstancia.vue';

/** Qué pasó con el dinero de un anticipo registrado por error y, si lo recibió otra persona, el anticipo correcto. */
defineProps<{
  errores: Record<string, string>;
  opcionesDePersonas: OpcionDeRegistro[];
  puedeEntregar: boolean;
  /** El día en que se registró la entrega del anticipo que se anula. */
  topeDeLaFecha: string | null;
  pregunta: string;
  /** Salió del dinero guardado y no puede registrar salidas: un monto menor vuelve a sacar dinero. */
  faltaElPermiso: boolean;
}>();
const edicion = defineModel<EdicionDeAnulacionPorError>({ required: true });
const nombre = useId();
const hoy = fechaDeHoy();
</script>

<template>
  <div class="space-y-3">
    <fieldset class="space-y-1">
      <legend class="text-sm font-semibold">{{ pregunta }}</legend>
      <label
        v-for="respuesta in RESPUESTAS_DE_LA_CAJA"
        :key="respuesta.valor"
        class="flex min-h-11 items-center gap-2 text-sm"
      >
        <input
          v-model="edicion.dinero"
          type="radio"
          :name="nombre"
          :value="respuesta.valor"
          :disabled="respuesta.valor === 'a_otra_persona' && !puedeEntregar"
          class="size-4"
        />
        {{ respuesta.texto }}
      </label>
      <p v-if="!puedeEntregar" class="text-xs text-tierra-600 dark:text-tierra-300">
        Si se lo llevó otra persona, lo anula quien tenga permiso de pagar anticipos.
      </p>
      <p v-if="errores.dineroDeLaCaja" class="text-sm text-red-600" role="alert">{{ errores.dineroDeLaCaja }}</p>
    </fieldset>
    <fieldset v-if="edicion.dinero === 'a_otra_persona'" class="space-y-3">
      <legend class="text-sm font-semibold">El anticipo que sí se entregó</legend>
      <p v-if="faltaElPermiso" class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="note">
        Para registrar un monto menor necesita además el permiso de registrar salidas del dinero guardado; con el mismo
        monto no hace falta. Pídalo a quien administra los usuarios.
      </p>
      <CampoSelector
        v-model="edicion.trabajadorId"
        etiqueta="Quién recibió el dinero"
        requerido
        :opciones="opcionesDePersonas"
        :error="errores.trabajadorId"
      />
      <div class="grid gap-3 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.monto"
          etiqueta="Monto entregado"
          requerido
          modo-de-entrada="decimal"
          placeholder="0.00"
          ayuda="No puede pasar de lo que se había registrado."
          :error="errores.monto"
        />
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha de entrega"
          tipo="date"
          :maximo="topeDeLaFecha ?? hoy"
          ayuda="No puede pasar del día en que se registró el anticipo que se anula."
          :error="errores.fecha"
        />
        <CampoTexto
          v-model="edicion.cuota"
          etiqueta="Cuota de cada planilla (opcional)"
          modo-de-entrada="decimal"
          ayuda="Vacía: en el mínimo de planillas de su empresa."
          :error="errores.cuota"
        />
        <CampoTexto
          v-model="edicion.pagador"
          etiqueta="Quién entregó el efectivo"
          requerido
          :longitud-maxima="150"
          :error="errores.pagador"
        />
      </div>
      <CampoInterruptor
        v-model="edicion.autorizacionEscrita"
        etiqueta="La persona pidió por escrito descontarlo en menos períodos del mínimo"
      />
      <ElegirConstancia v-model="edicion.constancia" etiqueta="Al recibir, la persona" :error="errores.constancia" />
      <p v-if="errores.correcto" class="text-sm text-red-600" role="alert">{{ errores.correcto }}</p>
    </fieldset>
  </div>
</template>
