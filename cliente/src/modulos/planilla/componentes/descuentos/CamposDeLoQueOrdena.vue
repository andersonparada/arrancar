<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import { NOMBRES_DE_ENTREGA, opcionesDe } from '../../composables/embargos/textos-del-oficio';
import CamposDeAlimentos from './CamposDeAlimentos.vue';
import CamposDeLaLiquidacion from './CamposDeLaLiquidacion.vue';
import SelectorDeBeneficiario from './SelectorDeBeneficiario.vue';

/** A quién se entrega lo retenido y qué alcanza la orden. */
defineProps<{ errores: Record<string, string>; esAlimentos: boolean }>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const entregas = opcionesDe(NOMBRES_DE_ENTREGA);
const puedeBuscarPersonas = usarSesion().puede('terceros.ver');
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">Qué ordena</legend>
    <CampoSelector
      v-model="edicion.entregaOrdenada"
      etiqueta="A quién manda entregar"
      requerido
      texto-vacio="Elija según el oficio"
      :opciones="entregas"
      :error="errores.entregaOrdenada"
    />
    <CampoTexto
      v-if="edicion.entregaOrdenada && edicion.entregaOrdenada !== 'al_beneficiario'"
      v-model="edicion.receptorOrdenado"
      :etiqueta="edicion.entregaOrdenada === 'al_juzgado' ? 'Juzgado que recibe' : 'Titular de la cuenta'"
      requerido
      :longitud-maxima="150"
      :error="errores.receptorOrdenado"
    />
    <CampoTexto
      v-if="edicion.entregaOrdenada === 'a_una_cuenta'"
      v-model="edicion.cuentaDeEntrega"
      etiqueta="Cuenta donde se deposita"
      requerido
      :longitud-maxima="60"
      :error="errores.cuentaDeEntrega"
    />
    <SelectorDeBeneficiario
      v-if="puedeBuscarPersonas"
      v-model="edicion.beneficiarioTerceroId"
      :etiqueta="esAlimentos ? 'Beneficiario de la pensión' : 'Beneficiario (acreedor)'"
      :ayuda="
        edicion.id && edicion.beneficiarioNombre
          ? `Hoy es ${edicion.beneficiarioNombre}; busque otro solo para cambiarlo.`
          : 'Obligatorio. Es la persona o institución a cuyo favor se retiene.'
      "
      :error="errores.beneficiarioTerceroId"
    />
    <p v-else class="text-sm text-amber-800 dark:text-amber-200" role="status">
      Para elegir el beneficiario necesita permiso de ver Terceros. Pida que otra persona registre la orden.
    </p>
    <CamposDeAlimentos v-if="esAlimentos" v-model="edicion" :errores="errores" />
    <CamposDeLaLiquidacion v-model="edicion" :errores="errores" :es-alimentos="esAlimentos" />
  </fieldset>
</template>
