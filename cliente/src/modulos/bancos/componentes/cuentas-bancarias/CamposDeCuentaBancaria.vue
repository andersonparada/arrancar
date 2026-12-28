<script setup lang="ts">
import CampoDeMoneda from '@/modulos/core/componentes/CampoDeMoneda.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { OPCIONES_DE_TIPO } from '../../composables/cuentas-bancarias/edicion-de-cuenta-bancaria';
import { esTarjeta } from '../../composables/cuentas-bancarias/tarjeta-de-credito';
import { TEXTOS_DE_TARJETA } from '../../textos-de-tarjeta';
import CamposDeTarjeta from './CamposDeTarjeta.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeCuentaBancaria } from '../../composables/cuentas-bancarias/edicion-de-cuenta-bancaria';

/** Los campos de la cuenta bancaria; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{
  errores: Record<string, string>;
  referencias: Record<'bancoId' | 'tarjetaPrincipalId', OpcionDeRegistro[]> & { sinBancos?: string };
}>();
const edicion = defineModel<EdicionDeCuentaBancaria>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre corto" requerido :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.bancoId"
      :etiqueta="esTarjeta(edicion) ? 'Banco emisor' : 'Banco'"
      :opciones="referencias.bancoId"
      :ayuda="referencias.sinBancos"
      :aviso-en-lista="referencias.sinBancos"
      requerido
      :error="errores.bancoId"
    />
    <CampoSelector
      v-model="edicion.tipo"
      etiqueta="Tipo"
      :opciones="opcionesDeLista(OPCIONES_DE_TIPO, false)"
      requerido
      :error="errores.tipo"
    />
    <CampoTexto
      v-model="edicion.numero"
      :etiqueta="esTarjeta(edicion) ? 'Número de cuenta del estado de cuenta' : 'Número de cuenta'"
      requerido
      :ayuda="esTarjeta(edicion) ? TEXTOS_DE_TARJETA.numeroDeCuenta.texto : undefined"
      :error="errores.numero"
    />
    <CampoDeMoneda v-model="edicion.moneda" :admite="!esTarjeta(edicion)" :error="errores.moneda" />
    <p v-if="edicion.id && edicion.moneda" class="-mt-2 text-xs text-tierra-500">
      La moneda solo se puede cambiar mientras la cuenta no tenga movimientos, ni siquiera anulados.
    </p>
    <CamposDeTarjeta
      v-if="esTarjeta(edicion)"
      v-model="edicion"
      :errores="errores"
      :tarjetas-principales="referencias.tarjetaPrincipalId"
    />
    <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
    <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
  </div>
</template>
