<script setup lang="ts">
import { ArrowRightLeft } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CabezasQueViajan from '../componentes/cabezas/CabezasQueViajan.vue';
import LoteQueRecibe from '../componentes/cabezas/LoteQueRecibe.vue';
import CamposDeTraslado from '../componentes/traslados/CamposDeTraslado.vue';
import SeleccionDeAnimales from '../componentes/traslados/SeleccionDeAnimales.vue';
import { usarMover } from '../composables/traslados/usar-mover';
import { VENTANAS_GANADERIA } from '../textos';

/** Mover animales sueltos o un lote completo, dentro de la finca o a otra, con el resumen antes de confirmar. */
const m = usarMover();
const { edicion } = m;
const ventana = VENTANAS_GANADERIA.mover;
const volver = { texto: 'Ver traslados', ruta: { name: 'ganaderia.traslados' } };
const QUE_SE_MUEVE = [
  { valor: 'animales', texto: 'Animales que marque' },
  { valor: 'lote', texto: 'Un lote' },
] as const;
</script>

<template>
  <form class="space-y-4" @submit.prevent="m.trasladar">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="volver" />

    <TarjetaBase class="space-y-4">
      <fieldset v-if="m.puedeElegirLote.value">
        <legend class="mb-2 font-semibold">¿Qué se mueve?</legend>
        <div class="flex flex-wrap gap-2">
          <label
            v-for="opcion in QUE_SE_MUEVE"
            :key="opcion.valor"
            class="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 ring-1 ring-tierra-300 has-checked:bg-campo-100 has-checked:ring-campo-600 dark:ring-tierra-600 dark:has-checked:bg-campo-900"
          >
            <input v-model="edicion.queSeMueve" type="radio" class="accent-campo-600" :value="opcion.valor" />
            {{ opcion.texto }}
          </label>
        </div>
      </fieldset>
      <h2 v-else class="font-semibold">Animales que se mueven</h2>

      <CampoSelector
        v-if="edicion.queSeMueve === 'lote'"
        v-model="edicion.loteId"
        etiqueta="Lote"
        :opciones="m.opcionesDeLotes.value"
        requerido
        :error="m.errores.value.loteId"
      />
      <SeleccionDeAnimales v-else v-model="edicion.animales" :limites="{}" />
      <CabezasQueViajan v-if="m.conCabezas.value" v-model="edicion.cabezas" :saldos="edicion.cabezas.saldos" />
      <p v-if="m.errores.value.animalIds" class="text-sm text-red-700 dark:text-red-400" role="alert">
        {{ m.errores.value.animalIds }}
      </p>
    </TarjetaBase>

    <TarjetaBase>
      <h2 class="mb-3 font-semibold">¿A dónde?</h2>
      <CamposDeTraslado
        v-model="edicion"
        :errores="m.errores.value"
        :fincas="m.fincas.value"
        :potreros="m.potreros.value"
        :cruza-de-finca="m.cruzaDeFinca.value"
        :sin-potrero="!!m.conCabezas.value"
      >
        <template #despues-de-la-finca>
          <LoteQueRecibe
            v-if="m.conCabezas.value && edicion.cabezas.parte"
            v-model="edicion.cabezas.loteDeDestinoId"
            :lotes="m.lotes.value"
            :especie="m.conCabezas.value.especie"
            :localidad-de-destino-id="edicion.localidadDeDestinoId"
          />
        </template>
      </CamposDeTraslado>
    </TarjetaBase>

    <div class="flex flex-wrap items-center justify-end gap-3">
      <p v-if="m.falta.value" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        {{ m.falta.value }}
      </p>
      <BotonBase tipo="submit" :icono="ArrowRightLeft" :cargando="m.enviando.value" :deshabilitado="!!m.falta.value">
        Revisar y mover
      </BotonBase>
    </div>
  </form>
</template>
