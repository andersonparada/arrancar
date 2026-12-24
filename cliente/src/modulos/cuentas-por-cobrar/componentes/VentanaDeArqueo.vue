<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  conteoMalEscrito,
  diferenciaDelConteo,
  efectivoContado,
  type EdicionDeArqueo,
} from '../composables/edicion-de-arqueo';
import type { MedioDePago } from '../servicios/tipos-de-caja';
import ChequesDelConteo from './ChequesDelConteo.vue';
import ConteoDeEfectivo from './ConteoDeEfectivo.vue';

/**
 * El arqueo del turno: cuenta el efectivo, los cheques y lo declarado por otros medios. Si la persona puede ver lo
 * esperado se le muestra la diferencia mientras cuenta; si el arqueo es ciego, no, y el sistema compara al registrar.
 */
const props = defineProps<{
  abierta: boolean;
  enviando: boolean;
  deCierre: boolean;
  errores: Record<string, string>;
  /** Lo esperado en efectivo; nulo si el arqueo es ciego para quien cuenta. */
  efectivoEsperado: string | null;
  otrosMedios: readonly MedioDePago[];
}>();
const edicion = defineModel<EdicionDeArqueo>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();

const contado = computed(() => efectivoContado(edicion.value));
const malEscrito = computed(() => conteoMalEscrito(edicion.value));
const diferencia = computed(() => diferenciaDelConteo(contado.value, props.efectivoEsperado));
const titulos = { cuadra: 'Cuadra', faltante: 'Faltante', sobrante: 'Sobrante' } as const;
</script>

<template>
  <VentanaModal
    :abierta="abierta"
    :titulo="deCierre ? 'Contar y cerrar el turno' : 'Arqueo de la caja'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-de-arqueo" class="space-y-6" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{
          deCierre
            ? 'Cuente todo lo que hay en la caja. Al registrar el conteo se le pedirá confirmar el cierre.'
            : 'Un arqueo a media jornada no cierra el turno.'
        }}
      </p>
      <ConteoDeEfectivo v-model="edicion.cantidades" :error="errores.conteo" />
      <ChequesDelConteo v-model="edicion.cheques" :error="errores.cheques" />
      <section v-if="otrosMedios.length" aria-labelledby="titulo-de-otros" class="space-y-3">
        <h3 id="titulo-de-otros" class="font-semibold">Otros medios de pago</h3>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          Lo que cobró con tarjeta, transferencia u otro medio en el turno; el sistema lo compara con lo registrado.
        </p>
        <p v-if="errores.otrosMedios" class="text-sm text-red-700 dark:text-red-400" role="alert">
          {{ errores.otrosMedios }}
        </p>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CampoTexto
            v-for="medio in otrosMedios"
            :key="medio.id"
            v-model="edicion.otrosMedios[medio.id]"
            :etiqueta="medio.nombre"
            modo-de-entrada="decimal"
            :revisar="errorDeMonto"
          />
        </div>
      </section>
      <div class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" aria-live="polite">
        <p v-if="malEscrito" class="text-red-700 dark:text-red-400">
          Hay una cifra mal escrita: corríjala para ver los totales.
        </p>
        <p v-if="!malEscrito">
          Efectivo contado: <strong class="tabular-nums">{{ formatearMonto(centavosATexto(contado)) }}</strong>
        </p>
        <p v-if="!malEscrito && diferencia">
          {{ titulos[diferencia.tipo] }}:
          <strong class="tabular-nums">{{ formatearMonto(diferencia.monto) }}</strong>
        </p>
        <p v-else-if="!diferencia" class="text-tierra-600 dark:text-tierra-300">
          Arqueo ciego: usted cuenta sin ver lo esperado; la diferencia la revisa el encargado.
        </p>
      </div>
      <CampoTexto
        v-model="edicion.motivoDeDiferencia"
        etiqueta="Motivo de la diferencia"
        multilinea
        :longitud-maxima="300"
        :requerido="!malEscrito && !!diferencia && diferencia.tipo !== 'cuadra'"
        :ayuda="
          diferencia ? 'Obligatorio si lo contado no coincide con lo esperado; queda registrado.' : 'Queda registrado.'
        "
        :error="errores.motivoDeDiferencia"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-arqueo" :cargando="enviando">
        {{ deCierre ? 'Registrar conteo' : 'Registrar arqueo' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
