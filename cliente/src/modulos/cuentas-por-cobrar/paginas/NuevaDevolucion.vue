<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import DineroDeDevolucion from '../componentes/saldos/DineroDeDevolucion.vue';
import OrigenesDeDevolucion from '../componentes/saldos/OrigenesDeDevolucion.vue';
import VentanaDeAutorizacionDeCaja from '../componentes/VentanaDeAutorizacionDeCaja.vue';
import { usarNuevaDevolucion } from '../composables/saldos/usar-nueva-devolucion';
import { MAXIMO_DEL_MOTIVO } from '../textos';
import { VENTANAS_DE_SALDOS } from '../textos-de-saldos';

/** Devolver saldo a favor: cliente, de qué recibos o notas sale, cómo se entrega y por qué. */
const route = useRoute();
const router = useRouter();
const texto = (valor: unknown): string | null => (typeof valor === 'string' ? valor : null);
const pantalla = usarNuevaDevolucion(texto(route.query.clienteId), texto(route.query.origen));
const { clienteId, edicion, errores, saldo } = pantalla;
const segunda = pantalla.segunda.ventana;
const volver = { texto: VENTANAS_DE_SALDOS.devoluciones, ruta: { name: 'cuentas-por-cobrar.devoluciones' } };
async function registrar(): Promise<void> {
  const creada = await pantalla.registrar();
  if (creada) await router.push({ name: 'cuentas-por-cobrar.devoluciones.ficha', params: { id: creada.id } });
}
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="VENTANAS_DE_SALDOS.nueva"
      :descripcion="VENTANAS_DE_SALDOS.descripcionDeLaNueva"
      :volver="volver"
    />
    <form class="space-y-4" novalidate @submit.prevent="registrar">
      <TarjetaBase class="space-y-4">
        <CampoSelector v-model="clienteId" etiqueta="Cliente" requerido :opciones="pantalla.clientes.opciones.value" />
        <p v-if="saldo.favor.cargando.value" class="text-sm text-tierra-500" role="status">Buscando…</p>
        <p v-else-if="saldo.favor.fallo.value" class="text-sm text-red-700 dark:text-red-400" role="alert">
          {{ saldo.favor.fallo.value }}
        </p>
        <p v-else-if="saldo.favor.datos.value && pantalla.origenes.value.length === 0" class="text-sm">
          Este cliente no tiene saldo a favor que devolver.
        </p>
        <OrigenesDeDevolucion v-model="edicion.montos" :origenes="pantalla.origenes.value" :errores="errores" />
        <p v-if="errores.origenes" class="text-sm text-red-700 dark:text-red-400" role="alert">
          {{ errores.origenes }}
        </p>
      </TarjetaBase>
      <TarjetaBase v-if="pantalla.origenes.value.length > 0" class="space-y-4">
        <p v-if="pantalla.falloDeMedios.value" class="text-sm text-red-700 dark:text-red-400" role="alert">
          {{ pantalla.falloDeMedios.value }}
        </p>
        <DineroDeDevolucion
          v-model="edicion"
          :medios="pantalla.medios.value"
          :disponibles="pantalla.disponibles.value"
          :avisos="pantalla.avisos.value"
          :errores="errores"
        />
        <CampoTexto
          v-model="edicion.motivo"
          etiqueta="Motivo"
          requerido
          multilinea
          :longitud-maxima="MAXIMO_DEL_MOTIVO"
          :error="errores.motivo"
        />
      </TarjetaBase>
      <div
        class="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tierra-200 bg-white/95 px-4 py-3 dark:border-tierra-700 dark:bg-tierra-900/95"
      >
        <p class="text-sm" aria-live="polite">
          Se devuelve <strong class="text-xl">{{ formatearMonto(centavosATexto(pantalla.total.value)) }}</strong>
        </p>
        <div class="flex gap-2">
          <BotonBase variante="secundario" @click="router.back()">Cancelar</BotonBase>
          <BotonBase
            tipo="submit"
            :cargando="pantalla.enviando.value"
            :deshabilitado="pantalla.cargandoMedios.value || !!pantalla.falloDeMedios.value"
          >
            Devolver
          </BotonBase>
        </div>
      </div>
    </form>
    <VentanaDeAutorizacionDeCaja
      v-model="segunda.edicion.value"
      :abierta="segunda.abierta.value"
      :resumen="segunda.operacion.value?.resumen ?? ''"
      :detalle="segunda.operacion.value?.detalle"
      :mensaje="segunda.mensaje.value"
      :enviando="segunda.enviando.value"
      @cerrar="segunda.cancelar"
      @autorizar="segunda.autorizar"
    />
  </div>
</template>
