<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { TotalDeSaldos } from '../../servicios/saldos-por-cuenta.api';

/**
 * Los lados, sin compensar: Bancos (saldo a favor), Sobregiros bancarios (saldo en contra, en valor absoluto) y, solo si
 * hay, Tarjetas de crédito (lo que se debe y lo que queda del límite) y las que tienen saldo a favor.
 */
const props = defineProps<{
  bancos: TotalDeSaldos;
  sobregiros: TotalDeSaldos;
  tarjetas: TotalDeSaldos;
  tarjetasConSaldoAFavor: TotalDeSaldos;
  nota: string;
}>();

interface GrupoDeTotales {
  titulo: string;
  total: TotalDeSaldos;
  /** Un grupo de tarjetas no tiene cheques posfechados: muestra el saldo por pagar y el disponible de crédito. */
  tarjetas?: boolean;
  porPagar?: boolean;
}

const grupos = computed<GrupoDeTotales[]>(() => {
  const lista: GrupoDeTotales[] = [
    { titulo: 'Bancos', total: props.bancos },
    { titulo: 'Sobregiros bancarios', total: props.sobregiros },
  ];
  if (props.tarjetas.cantidadDeCuentas) {
    lista.push({ titulo: 'Tarjetas de crédito', total: props.tarjetas, tarjetas: true, porPagar: true });
  }
  if (props.tarjetasConSaldoAFavor.cantidadDeCuentas) {
    lista.push({ titulo: 'Tarjetas con saldo a favor', total: props.tarjetasConSaldoAFavor, tarjetas: true });
  }
  return lista;
});
</script>

<template>
  <section aria-label="Totales sin compensar" class="space-y-3 break-inside-avoid">
    <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <TarjetaBase v-for="grupo in grupos" :key="grupo.titulo">
        <h3 class="font-semibold">Total {{ grupo.titulo }}</h3>
        <p class="text-xs text-tierra-500">{{ grupo.total.cantidadDeCuentas }} cuenta(s)</p>
        <dl class="mt-2 space-y-1 text-sm">
          <div class="flex justify-between gap-3">
            <dt>{{ grupo.tarjetas ? (grupo.porPagar ? 'Saldo por pagar' : 'Saldo a favor') : 'Saldo en libros' }}</dt>
            <dd class="tabular-nums">{{ formatearMonto(grupo.total.saldoEnLibros) }}</dd>
          </div>
          <div v-if="!grupo.tarjetas" class="flex justify-between gap-3">
            <dt>Cheques posfechados</dt>
            <dd class="tabular-nums">{{ formatearMonto(grupo.total.chequesPosfechados) }}</dd>
          </div>
          <div class="flex justify-between gap-3 font-semibold">
            <dt>{{ grupo.tarjetas ? 'Disponible de crédito' : 'Disponible' }}</dt>
            <dd class="tabular-nums">{{ formatearMonto(grupo.total.disponible) }}</dd>
          </div>
        </dl>
      </TarjetaBase>
    </div>
    <p v-if="nota" class="text-xs text-tierra-600 dark:text-tierra-300">{{ nota }}</p>
  </section>
</template>
