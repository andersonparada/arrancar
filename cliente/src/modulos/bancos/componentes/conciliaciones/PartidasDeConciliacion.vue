<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import {
  ROTULO_DE_CARGA_INICIAL,
  TITULO_DE_CUOTAS_POR_FACTURAR,
  TITULO_DE_COBRADOS_ANTES,
} from '../../composables/conciliaciones/textos-de-carga-inicial';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Partida, PartidasDeConciliacion } from '../../servicios/conciliaciones.api';

/** Las partidas pendientes (sin marcar) del documento, agrupadas: cheques, otros débitos y créditos en tránsito. */
const props = defineProps<{ partidas: PartidasDeConciliacion }>();

const GRUPOS: { clave: keyof PartidasDeConciliacion; titulo: string; signo: string }[] = [
  { clave: 'chequesEnCirculacion', titulo: 'Cheques en circulación', signo: '+' },
  { clave: 'otrosDebitosEnTransito', titulo: 'Otros débitos en tránsito', signo: '+' },
  { clave: 'creditosEnTransito', titulo: 'Créditos y depósitos en tránsito', signo: '−' },
  { clave: 'cobradosAntesDeSuFecha', titulo: TITULO_DE_COBRADOS_ANTES, signo: '−' },
  { clave: 'cuotasPorFacturar', titulo: TITULO_DE_CUOTAS_POR_FACTURAR, signo: '+' },
];

const GRUPOS_OPCIONALES: (keyof PartidasDeConciliacion)[] = ['cobradosAntesDeSuFecha', 'cuotasPorFacturar'];
const partidasDe = (clave: keyof PartidasDeConciliacion): Partida[] => props.partidas[clave] ?? [];
/** «Cobrados antes de su fecha» y «Cuotas por facturar» solo se muestran cuando tienen partidas. */
const grupos = computed(() => GRUPOS.filter((g) => !GRUPOS_OPCIONALES.includes(g.clave) || partidasDe(g.clave).length));

const descripcionDeDocumento = (p: Partida): string =>
  p.numeroDeCheque ? `Cheque ${p.numeroDeCheque} · ${p.beneficiario ?? ''}` : (p.beneficiario ?? p.referencia ?? '—');
const descripcion = (p: Partida): string =>
  p.cuota
    ? `Cuota ${p.cuota.numero} de ${p.cuota.total} · ${p.beneficiario ?? p.referencia ?? '—'}`
    : descripcionDeDocumento(p);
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
          <span class="shrink-0 whitespace-nowrap font-medium">{{ formatearMonto(p.monto) }}</span>
        </li>
      </ul>
    </TarjetaBase>
  </div>
</template>
