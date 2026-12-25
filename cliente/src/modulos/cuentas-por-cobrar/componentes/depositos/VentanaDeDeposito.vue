<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDeDeposito } from '../../composables/depositos/edicion-de-deposito';
import type { ReciboPendiente } from '../../servicios/tipos-de-depositos';
import { VENTANAS_DE_DEPOSITOS } from '../../textos-de-depositos';
import DineroSinReciboDelDeposito from './DineroSinReciboDelDeposito.vue';
import ListaDeRecibosPendientes from './ListaDeRecibosPendientes.vue';

/** Depositar efectivo cobrado directo: recibos que se marcan, la cuenta, lo depositado y la diferencia explicada. */
const props = defineProps<{
  /** Al corregir cambian el título y el botón. */
  titulo?: string;
  textoDelBoton?: string;
  abierta: boolean;
  enviando: boolean;
  cargando: boolean;
  errores: Record<string, string>;
  recibos: ReciboPendiente[];
  cuentas: { valor: string | null; texto: string }[];
  /** Lo que suman los recibos marcados, en centavos. */
  marcadoCentavos: number;
  /** Los recibos marcados más lo sin recibo. */
  totalCentavos: number;
  topeCentavos: number | null;
  sobreElTopeCentavos: number;
  /** Depositado menos cobrado, en centavos; `null` si el monto escrito no sirve. */
  diferenciaCentavos: number | null;
  avisoDeCuentas: string | null;
}>();
const edicion = defineModel<EdicionDeDeposito>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: []; alternar: [cobroId: string]; marcarTodos: [] }>();

const hayDiferencia = computed(() => props.diferenciaCentavos !== null && props.diferenciaCentavos !== 0);
const textoDeLaDiferencia = computed(() => {
  const dif = props.diferenciaCentavos ?? 0;
  const monto = formatearMonto(centavosATexto(Math.abs(dif)));
  return dif < 0 ? `Faltan ${monto} frente a lo cobrado.` : `Sobran ${monto} frente a lo cobrado.`;
});
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="titulo ?? VENTANAS_DE_DEPOSITOS.ventana" @cerrar="emit('cerrar')">
    <form id="form-de-deposito" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ VENTANAS_DE_DEPOSITOS.resumenDeLaVentana }}</p>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <template v-else>
        <p v-if="recibos.length === 0" class="text-sm" role="status">No hay recibos pendientes de depositar.</p>
        <div v-else class="flex items-center justify-between gap-2">
          <BotonBase variante="fantasma" pequeno @click="emit('marcarTodos')">Marcar o quitar todos</BotonBase>
          <p class="text-sm font-semibold">Suman {{ formatearMonto(centavosATexto(marcadoCentavos)) }}</p>
        </div>
        <ListaDeRecibosPendientes
          v-if="recibos.length > 0"
          :recibos="recibos"
          :marcados="edicion.cobroIds"
          :error="errores.cobroIds"
          @alternar="emit('alternar', $event)"
        />
        <DineroSinReciboDelDeposito
          v-model="edicion"
          :errores="errores"
          :tope-centavos="topeCentavos"
          :sobre-el-tope-centavos="sobreElTopeCentavos"
          :hay-recibos-sin-marcar="recibos.length > edicion.cobroIds.length"
        />
        <p class="text-sm font-semibold" role="status">
          Total del depósito: {{ formatearMonto(centavosATexto(totalCentavos)) }}
        </p>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="space-y-1">
            <CampoSelector
              v-model="edicion.cuentaBancariaId"
              etiqueta="Cuenta donde se depositó"
              :opciones="cuentas"
              requerido
              :error="errores.cuentaBancariaId"
            />
            <p v-if="avisoDeCuentas" class="text-sm text-red-700 dark:text-red-400" role="alert">
              {{ avisoDeCuentas }}
            </p>
          </div>
          <CampoTexto
            v-model="edicion.fecha"
            etiqueta="Fecha del depósito"
            tipo="date"
            ayuda="Si la deja vacía se usa la de hoy."
            :error="errores.fecha"
          />
          <CampoTexto
            v-model="edicion.montoDepositado"
            etiqueta="Monto depositado"
            modo-de-entrada="decimal"
            :placeholder="totalCentavos > 0 ? centavosATexto(totalCentavos) : ''"
            ayuda="Si lo deja vacío se deposita el total."
            :error="errores.montoDepositado"
          />
          <CampoTexto
            v-model="edicion.referencia"
            etiqueta="Boleta o referencia (opcional)"
            :longitud-maxima="100"
            :error="errores.referencia"
          />
        </div>
        <div v-if="hayDiferencia" class="space-y-2" role="alert">
          <p class="text-sm font-semibold text-red-700 dark:text-red-400">{{ textoDeLaDiferencia }}</p>
          <CampoTexto
            v-model="edicion.motivoDeDiferencia"
            etiqueta="Motivo de la diferencia"
            multilinea
            requerido
            :longitud-maxima="300"
            ayuda="Queda registrado en la auditoría."
            :error="errores.motivoDeDiferencia"
          />
        </div>
      </template>
      <slot />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-de-deposito"
        :cargando="enviando"
        :deshabilitado="cargando || totalCentavos <= 0"
      >
        {{ textoDelBoton ?? 'Depositar' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
