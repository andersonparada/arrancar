<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeDevolucion } from '../../composables/saldos/edicion-de-devolucion';
import type { MedioDeBancos, MediosParaDevolver } from '../../servicios/tipos-de-saldos';

/** Cómo se entrega el dinero: con Bancos, cheque o nota de débito; sin Bancos solo se registra. */
defineProps<{ medios: MediosParaDevolver; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeDevolucion>({ required: true });
const porNombre = (lista: MedioDeBancos[]) => [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const MEDIOS = [
  { valor: null, texto: 'Elija cómo' },
  { valor: 'cheque' as const, texto: 'Cheque' },
  { valor: 'nota_de_debito' as const, texto: 'Nota de débito (transferencia o retiro)' },
];
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
    <template v-if="medios.bancosActivo">
      <CampoSelector
        v-model="edicion.medio"
        etiqueta="Cómo se devuelve"
        requerido
        :opciones="MEDIOS"
        :error="errores.medio"
      />
      <CampoSelector
        v-if="edicion.medio === 'cheque'"
        v-model="edicion.chequeraId"
        etiqueta="Chequera"
        requerido
        :opciones="opcionesDeRegistros(porNombre(medios.chequeras), (m) => m.nombre, true)"
        :error="errores.chequeraId"
      />
      <CampoSelector
        v-if="edicion.medio === 'nota_de_debito'"
        v-model="edicion.cuentaBancariaId"
        etiqueta="Cuenta bancaria"
        requerido
        :opciones="opcionesDeRegistros(porNombre(medios.cuentas), (m) => m.nombre, true)"
        :error="errores.cuentaBancariaId"
      />
      <CampoTexto
        v-if="edicion.medio"
        v-model="edicion.beneficiario"
        etiqueta="A nombre de"
        ayuda="Vacío: a nombre del cliente."
        :longitud-maxima="150"
        :error="errores.beneficiario"
      />
      <CampoTexto
        v-if="edicion.medio === 'nota_de_debito'"
        v-model="edicion.referencia"
        etiqueta="Referencia"
        :longitud-maxima="100"
        :error="errores.referencia"
      />
      <label v-if="edicion.medio === 'cheque'" class="flex items-center gap-2 text-sm">
        <input v-model="edicion.noNegociable" type="checkbox" class="size-5 rounded accent-campo-700" />
        Cheque no negociable
      </label>
    </template>
    <p v-else class="text-sm text-tierra-600 sm:col-span-2 dark:text-tierra-300">
      La cuenta no usa Bancos: la devolución solo se registra. Anote en el motivo cómo entregó el dinero.
    </p>
  </div>
</template>
