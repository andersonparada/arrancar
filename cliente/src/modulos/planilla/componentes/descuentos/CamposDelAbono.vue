<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import {
  AYUDA_PARA_NO_DESCONTAR_DOS_VECES,
  type EdicionDeAbono,
} from '../../composables/descuentos/abono-de-descuento';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';

/** Los datos de un abono nuevo: en efectivo, quién lo recibió; si la empresa lleva bancos, la cuenta donde entró el depósito. */
defineProps<{
  errores: Record<string, string>;
  cuentas: OpcionBuscable<string>[];
  puedeVerCuentas: boolean;
}>();
const edicion = defineModel<EdicionDeAbono>({ required: true });
const hoy = fechaDeHoy();
</script>

<template>
  <div class="space-y-3">
    <h3 class="text-sm font-semibold">
      {{ edicion.porDeposito ? 'Registrar un abono depositado en el banco' : 'Registrar un abono en efectivo' }}
    </h3>
    <p class="rounded-xl bg-tierra-50 p-3 text-sm text-tierra-700 dark:bg-tierra-800/60 dark:text-tierra-200">
      {{ AYUDA_PARA_NO_DESCONTAR_DOS_VECES }}
      <template v-if="edicion.porDeposito">
        Si recibió efectivo, deposítelo primero y regístrelo con la fecha en que lo recibió.
      </template>
    </p>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.monto"
        etiqueta="Monto que devolvió"
        requerido
        modo-de-entrada="decimal"
        placeholder="0.00"
        :error="errores.monto"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        :maximo="hoy"
        ayuda="Vacía: hoy."
        :error="errores.fecha"
      />
    </div>
    <template v-if="edicion.porDeposito">
      <CampoSelector
        v-model="edicion.cuentaBancariaId"
        etiqueta="Cuenta de la empresa donde se depositó"
        requerido
        :opciones="cuentas"
        texto-vacio="Elija la cuenta"
        :error="errores.cuentaBancariaId"
      />
      <p v-if="!cuentas.length" class="text-sm text-amber-800 dark:text-amber-200" role="status">
        {{
          puedeVerCuentas
            ? 'No hay cuentas en quetzales activas: créelas en Cuentas bancarias.'
            : 'Su usuario no puede ver las cuentas bancarias: pida el permiso o que otra persona registre el abono.'
        }}
      </p>
      <CampoTexto
        v-model="edicion.referencia"
        etiqueta="Número de la boleta (opcional)"
        :longitud-maxima="60"
        ayuda="Sirve para encontrar el depósito al conciliar con el banco."
        :error="errores.referencia"
      />
    </template>
    <CampoTexto
      v-else
      v-model="edicion.recibidoPor"
      etiqueta="Quién recibió el dinero"
      requerido
      :longitud-maxima="150"
      :error="errores.recibidoPor"
    />
    <CampoTexto
      v-model="edicion.motivo"
      etiqueta="Motivo"
      requerido
      multilinea
      :longitud-maxima="300"
      :error="errores.motivo"
    />
  </div>
</template>
