<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import TipoDeCambioDeLaCuenta from '../comunes/TipoDeCambioDeLaCuenta.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { usarMonedaDeLaCuenta } from '../../composables/comunes/moneda-inyectada';
import type { EdicionDeSaldoInicial } from '../../composables/saldos-iniciales/edicion-de-saldo-inicial';
import {
  AYUDA_DE_LIBROS_ANTERIORES,
  AYUDA_DE_SEPARAR,
  AYUDA_DEL_SALDO_DEL_BANCO,
  ETIQUETA_DE_LIBROS_ANTERIORES,
} from '../../textos-de-apertura';

/**
 * La cabecera de la cuenta: el saldo según el estado de cuenta a la fecha de corte y, solo para comparar, el saldo de
 * la cuenta contable en los libros anteriores. Con el saldo «de antes» la misma ventana lo separa en partidas.
 */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  /** La fecha de corte `AAAA-MM-DD`: también es la del tipo de cambio de una cuenta extranjera. */
  corte: string;
  nuevo: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeSaldoInicial>({ required: true });
const moneda = usarMonedaDeLaCuenta();

const titulo = computed(() => {
  if (edicion.value.separando) return 'Separar el saldo en partidas';
  return props.nuevo ? 'Registrar saldo inicial' : 'Corregir saldo inicial';
});
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-saldo-inicial" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p v-if="edicion.separando" class="text-sm text-tierra-600 dark:text-tierra-300">{{ AYUDA_DE_SEPARAR }}</p>
      <CampoNumero
        v-model="edicion.saldoSegunEstadoDeCuenta"
        modo-de-entrada="text"
        :etiqueta="`Saldo según el estado de cuenta al ${formatearFecha(corte)}`"
        paso="any"
        requerido
        :ayuda="AYUDA_DEL_SALDO_DEL_BANCO"
        :error="errores.saldoSegunEstadoDeCuenta"
      />
      <TipoDeCambioDeLaCuenta
        v-model:confirmar-tipo-anterior="edicion.confirmarTipoAnterior"
        :moneda="moneda"
        :fecha="corte"
        :monto="edicion.saldoSegunEstadoDeCuenta"
      />
      <CampoNumero
        v-model="edicion.saldoSegunLibrosAnteriores"
        modo-de-entrada="text"
        :etiqueta="moneda === 'GTQ' ? ETIQUETA_DE_LIBROS_ANTERIORES : `${ETIQUETA_DE_LIBROS_ANTERIORES} (en quetzales)`"
        paso="any"
        :ayuda="AYUDA_DE_LIBROS_ANTERIORES"
        :error="errores.saldoSegunLibrosAnteriores"
      />
      <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-saldo-inicial" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
