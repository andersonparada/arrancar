<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  alternarCargo,
  AVISO_DE_DOS_CLASES,
  claseDeApertura,
  marcarTodos,
  mezclaClases,
  seCorrigeEnSuSaldo,
} from '../../composables/saldos-iniciales/edicion-de-apertura';
import { nombreDelTipo } from '../../textos';
import type { CargoDeApertura } from '../../servicios/saldos-iniciales.api';

/** Los documentos de saldo inicial del cliente: se marcan y se escribe cuánto se da por cobrado de cada uno. */
const props = defineProps<{
  cargos: CargoDeApertura[];
  errores: Record<string, string>;
  /** Con la carga abierta solo se marcan los que ya tienen movimientos. */
  cargaAbierta: boolean;
}>();
const montos = defineModel<Record<string, string>>({ required: true });
const nombre = ({ tipo, etiqueta }: CargoDeApertura) => `${nombreDelTipo(tipo)} ${etiqueta}`;
const bloqueado = (cargo: CargoDeApertura) => seCorrigeEnSuSaldo(cargo, props.cargaAbierta);
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="sr-only">Documentos de saldo inicial con saldo</legend>
    <div class="flex flex-wrap justify-end gap-2">
      <BotonBase
        variante="secundario"
        pequeno
        @click="montos = marcarTodos(props.cargos.filter((cargo) => !bloqueado(cargo)))"
        >Marcar todos</BotonBase
      >
      <BotonBase variante="fantasma" pequeno @click="montos = {}">Quitar marcas</BotonBase>
    </div>
    <p v-if="mezclaClases(montos, cargos)" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ AVISO_DE_DOS_CLASES }}
    </p>
    <p v-else-if="errores.documentos" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ errores.documentos }}
    </p>
    <TarjetaBase v-for="cargo in cargos" :key="cargo.id" class="grid gap-3 sm:grid-cols-2 sm:items-center">
      <label class="flex items-start gap-3">
        <input
          type="checkbox"
          class="mt-1 size-4 rounded border-tierra-300 text-campo-600 focus:ring-campo-500"
          :checked="cargo.id in montos"
          :disabled="bloqueado(cargo)"
          @change="montos = alternarCargo(montos, cargo)"
        />
        <span>
          <span class="block font-semibold">{{ nombre(cargo) }}</span>
          <span class="block text-sm text-tierra-600 dark:text-tierra-300">
            {{ formatearFecha(cargo.fecha) }} · {{ claseDeApertura(cargo.clase) }} · debe
            {{ formatearMonto(cargo.saldo) }}
          </span>
          <span v-if="bloqueado(cargo)" class="block text-sm text-tierra-600 dark:text-tierra-300">
            Todavía no tiene movimientos: corríjalo en Saldos iniciales.
          </span>
        </span>
      </label>
      <CampoTexto
        v-if="cargo.id in montos"
        :model-value="montos[cargo.id]"
        :etiqueta="`Dar por cobrado de ${nombre(cargo)} (Q)`"
        modo-de-entrada="decimal"
        :error="errores[cargo.id]"
        @update:model-value="montos = { ...montos, [cargo.id]: String($event ?? '') }"
      />
    </TarjetaBase>
  </fieldset>
</template>
