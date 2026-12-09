<script setup lang="ts">
import { usarMonedaDeLaCuenta } from '../../composables/comunes/moneda-inyectada';
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { ROTULO_DE_CARGA_INICIAL } from '../../composables/conciliaciones/textos-de-carga-inicial';
import { gruposDePartidas } from '../../composables/conciliaciones/grupos-de-partidas';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Partida, PartidasDeConciliacion } from '../../servicios/conciliaciones.api';

/** Las partidas pendientes (sin marcar) del documento, agrupadas: cheques, otros débitos y créditos en tránsito. */
const props = defineProps<{ partidas: PartidasDeConciliacion; tarjeta?: boolean }>();

const partidasDe = (clave: keyof PartidasDeConciliacion): Partida[] => props.partidas[clave] ?? [];
const grupos = computed(() => gruposDePartidas(props.partidas, !!props.tarjeta));

const descripcionDeDocumento = (p: Partida): string =>
  p.numeroDeCheque ? `Cheque ${p.numeroDeCheque} · ${p.beneficiario ?? ''}` : (p.beneficiario ?? p.referencia ?? '—');
const descripcion = (p: Partida): string =>
  p.cuota
    ? `Cuota ${p.cuota.numero} de ${p.cuota.total} · ${p.beneficiario ?? p.referencia ?? '—'}`
    : descripcionDeDocumento(p);

/** La moneda de la cuenta de la pantalla: todos los montos van en ella. */
const moneda = usarMonedaDeLaCuenta();
</script>

<template>
  <div class="space-y-3">
    <TarjetaBase v-for="grupo in grupos" :key="grupo.clave" class="space-y-2">
      <p class="text-sm font-semibold">{{ grupo.signo }} {{ grupo.titulo }}</p>
      <p v-if="!partidasDe(grupo.clave).length" class="text-sm text-tierra-500">Ninguno.</p>
      <ul v-else class="divide-y divide-tierra-100 text-sm dark:divide-tierra-800">
        <li
          v-for="p in partidasDe(grupo.clave)"
          :key="`${p.movimientoId}-${p.cuota?.numero ?? ''}`"
          class="flex items-start gap-3 py-1.5"
        >
          <span class="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-start sm:gap-3">
            <span class="shrink-0 text-xs text-tierra-500 sm:w-24 sm:text-sm">{{ formatearFecha(p.fecha) }}</span>
            <span class="min-w-0 flex-1 space-y-1">
              <span class="block break-words">{{ descripcion(p) }}</span>
              <InsigniaBase v-if="p.deApertura">{{ ROTULO_DE_CARGA_INICIAL }}</InsigniaBase>
            </span>
          </span>
          <span class="shrink-0 whitespace-nowrap font-medium">{{ formatearMonto(p.monto, moneda) }}</span>
        </li>
      </ul>
    </TarjetaBase>
  </div>
</template>
