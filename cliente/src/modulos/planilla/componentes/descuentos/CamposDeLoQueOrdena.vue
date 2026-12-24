<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import CamposDeAlimentos from './CamposDeAlimentos.vue';
import CamposDeLaEntrega from './CamposDeLaEntrega.vue';
import CamposDeLaLiquidacion from './CamposDeLaLiquidacion.vue';
import SelectorDeBeneficiario from './SelectorDeBeneficiario.vue';

/** A quién se entrega lo retenido y qué alcanza la orden. */
defineProps<{ errores: Record<string, string>; esAlimentos: boolean }>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const puedeBuscarPersonas = usarSesion().puede('terceros.ver');
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">Qué ordena</legend>
    <CamposDeLaEntrega v-model="edicion" :errores="errores" />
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
      Para elegir el beneficiario necesita permiso de ver Clientes. Pida que otra persona registre la orden.
    </p>
    <CamposDeAlimentos v-if="esAlimentos" v-model="edicion" :errores="errores" />
    <CamposDeLaLiquidacion v-model="edicion" :errores="errores" :es-alimentos="esAlimentos" />
  </fieldset>
</template>
