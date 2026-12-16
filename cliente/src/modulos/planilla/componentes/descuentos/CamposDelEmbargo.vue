<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import SelectorDeBeneficiario from './SelectorDeBeneficiario.vue';

/** Lo propio de un embargo: la orden del juzgado, a quién se entrega y qué alcanza. */
defineProps<{ errores: Record<string, string>; esAlimentos: boolean }>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const puedeBuscarPersonas = usarSesion().puede('terceros.ver');
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">La orden del juzgado</legend>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.juzgado"
        etiqueta="Juzgado"
        requerido
        :longitud-maxima="120"
        :error="errores.juzgado"
      />
      <CampoTexto
        v-model="edicion.expediente"
        etiqueta="Número de expediente"
        requerido
        :longitud-maxima="60"
        :error="errores.expediente"
      />
    </div>
    <CampoTexto
      v-model="edicion.fechaDeNotificacion"
      etiqueta="Fecha en que se notificó"
      tipo="date"
      requerido
      ayuda="Con varios embargos, el que se notificó primero se descuenta primero."
      :error="errores.fechaDeNotificacion"
    />
    <SelectorDeBeneficiario
      v-if="puedeBuscarPersonas"
      v-model="edicion.beneficiarioTerceroId"
      :etiqueta="esAlimentos ? 'Quién recibe la pensión' : 'Quién recibe lo embargado'"
      :ayuda="
        edicion.id && edicion.beneficiarioTerceroId
          ? 'Ya tiene beneficiario; busque otro solo para cambiarlo.'
          : 'Opcional al registrar, pero hace falta para pagar la retención. Puede ser el juzgado (depósito judicial) o el acreedor; anote lo que indique la orden.'
      "
      :error="errores.beneficiarioTerceroId"
    />
    <CampoTexto
      v-if="esAlimentos"
      v-model="edicion.alimentosAtrasadosDesde"
      etiqueta="Alimentos atrasados desde"
      tipo="date"
      ayuda="Solo si la orden cobra alimentos de meses anteriores; escriba desde qué fecha se deben."
      :error="errores.alimentosAtrasadosDesde"
    />
    <CampoInterruptor
      v-model="edicion.incluyeBonificacion"
      etiqueta="Alcanza la bonificación incentivo"
      descripcion="Solo si la orden lo dice."
    />
    <CampoInterruptor
      v-model="edicion.alcanzaAguinaldoYBono14"
      etiqueta="Alcanza el aguinaldo y el Bono 14"
      descripcion="Solo si la orden lo dice."
    />
  </fieldset>
</template>
