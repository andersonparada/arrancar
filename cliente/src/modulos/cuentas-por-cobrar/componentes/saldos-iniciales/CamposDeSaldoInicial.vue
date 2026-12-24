<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { ClaseDeRecibo } from '../../servicios/tipos-de-pagos-en-caja';
import ClaseDelSobrante from '../compartido/ClaseDelSobrante.vue';
import CamposDeAnticipoInicial from './CamposDeAnticipoInicial.vue';
import {
  AYUDA_DE_CLASE_DEL_SALDO,
  AYUDA_DE_SALDO_PENDIENTE,
  ayudaDelTipo,
  esCargoInicial,
  esSaldoAFavorInicial,
  OPCIONES_DE_TIPO_INICIAL,
  type EdicionDeSaldoInicial,
} from '../../composables/saldos-iniciales/edicion-de-saldo-inicial';

/** Los campos de un saldo inicial; se muestran solo los que lleva el tipo elegido. */
const props = defineProps<{
  errores: Record<string, string>;
  clientes: OpcionBuscable<string | null>[];
  claseSugerida?: ClaseDeRecibo | null;
}>();
const edicion = defineModel<EdicionDeSaldoInicial>({ required: true });
const favor = computed(() => esSaldoAFavorInicial(edicion.value.tipo));
const cargo = computed(() => esCargoInicial(edicion.value.tipo));
const errores = computed(() => props.errores);
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoSelector
      v-model="edicion.clienteId"
      etiqueta="Cliente"
      :opciones="clientes"
      requerido
      :error="errores.clienteId"
    />
    <CampoSelector
      v-model="edicion.tipo"
      etiqueta="Tipo"
      :opciones="OPCIONES_DE_TIPO_INICIAL"
      :ayuda="ayudaDelTipo(edicion.tipo)"
      :error="errores.tipo"
    />
    <template v-if="!favor">
      <CampoTexto
        v-model="edicion.serie"
        etiqueta="Serie"
        sin-correccion
        :longitud-maxima="30"
        :error="errores.serie"
      />
      <CampoTexto
        v-model="edicion.numero"
        etiqueta="Número"
        requerido
        sin-correccion
        :longitud-maxima="30"
        :error="errores.numero"
      />
    </template>
    <CampoTexto
      v-model="edicion.fechaEmision"
      :etiqueta="favor ? 'Fecha en que se recibió' : 'Fecha de emisión'"
      tipo="date"
      requerido
      :error="errores.fechaEmision"
    />
    <CampoTexto
      v-if="cargo"
      v-model="edicion.vencimiento"
      etiqueta="Vencimiento"
      tipo="date"
      ayuda="Si lo deja vacío se usa el plazo del cliente."
      :error="errores.vencimiento"
    />
    <CampoTexto
      v-if="!favor"
      v-model="edicion.total"
      etiqueta="Total del documento (Q)"
      modo-de-entrada="decimal"
      requerido
      :error="errores.total"
    />
    <CampoTexto
      v-model="edicion.saldoPendiente"
      :etiqueta="favor ? 'Monto a favor (Q)' : 'Saldo pendiente (Q)'"
      modo-de-entrada="decimal"
      requerido
      :ayuda="favor ? undefined : AYUDA_DE_SALDO_PENDIENTE"
      :error="errores.saldoPendiente"
    />
    <ClaseDelSobrante
      v-if="favor"
      v-model="edicion.claseDelSaldoAFavor"
      class="sm:col-span-2"
      :sugerida="claseSugerida"
      :ayuda="AYUDA_DE_CLASE_DEL_SALDO"
      :error="errores.claseDelSaldoAFavor"
    />
    <CamposDeAnticipoInicial v-if="favor" v-model="edicion" :errores="errores" />
    <CampoTexto
      v-model="edicion.referencia"
      etiqueta="Referencia del sistema anterior"
      :longitud-maxima="100"
      :error="errores.referencia"
    />
    <template v-if="cargo">
      <CampoTexto
        v-model="edicion.contrasenaDelCliente"
        etiqueta="Contraseña del cliente"
        sin-correccion
        :error="errores.contrasenaDelCliente"
      />
      <CampoTexto
        v-model="edicion.fechaDeContrasena"
        etiqueta="Fecha de la contraseña"
        tipo="date"
        :error="errores.fechaDeContrasena"
      />
      <CampoTexto
        v-model="edicion.fechaProbableDePago"
        etiqueta="Fecha probable de pago"
        tipo="date"
        :error="errores.fechaProbableDePago"
      />
    </template>
  </div>
</template>
