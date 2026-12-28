<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { usarCobro } from '../composables/usar-cobro';
import { NO_SABEMOS_SI_QUEDO, preguntaDeOtraVenta, yaEstabaGuardada } from '../textos-de-venta-sin-confirmar';

/**
 * La venta de la que no se supo si quedó guardada. No se cierra: se comprueba y, si ya estaba con otro contenido, se ve o
 * se registra otra aparte.
 */
const props = defineProps<{ cobro: ReturnType<typeof usarCobro> }>();
const emit = defineEmits<{ soltada: [] }>();
const { sinConfirmar, yaGuardada, cobrando } = props.cobro;
const router = useRouter();
const sesion = usarSesion();

/** La venta se armó más abajo en la pantalla: al quedar en duda, se sube a este aviso. */
const aviso = ref<HTMLElement | null>(null);
watch(sinConfirmar, async (enDuda) => {
  if (!enDuda) return;
  await nextTick();
  aviso.value?.scrollIntoView({ block: 'center' });
  aviso.value?.focus({ preventScroll: true });
});

async function verLaVenta(ventaId: string): Promise<void> {
  props.cobro.soltar();
  emit('soltada');
  if (sesion.puede('cuentas-por-cobrar.ventas.ver'))
    await router.push({ name: 'cuentas-por-cobrar.venta', params: { ventaId } });
}

async function esOtra(numero: string): Promise<void> {
  if (await usarAvisos().confirmar(preguntaDeOtraVenta(numero))) await props.cobro.registrarOtra();
}
</script>

<template>
  <div v-if="sinConfirmar" ref="aviso" tabindex="-1" class="rounded-2xl print:hidden">
    <TarjetaBase class="space-y-3 border-2 border-amber-400" role="alert">
      <template v-if="yaGuardada">
        <p>{{ yaEstabaGuardada(yaGuardada.numero, formatearMonto(yaGuardada.total)) }}</p>
        <div class="flex flex-wrap gap-2">
          <BotonBase @click="verLaVenta(yaGuardada.ventaId)">
            {{ sesion.puede('cuentas-por-cobrar.ventas.ver') ? 'Ver la venta' : 'Entendido' }}
          </BotonBase>
          <BotonBase variante="secundario" :deshabilitado="cobrando" @click="esOtra(yaGuardada.numero)">
            Es otra venta
          </BotonBase>
        </div>
      </template>
      <template v-else>
        <p>{{ NO_SABEMOS_SI_QUEDO }}</p>
        <BotonBase :deshabilitado="cobrando" @click="cobro.comprobar">Comprobar</BotonBase>
      </template>
    </TarjetaBase>
  </div>
</template>
