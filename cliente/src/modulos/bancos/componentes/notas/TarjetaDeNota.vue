<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { CLASE_DE_TIPO, SIGNO_DE_TIPO, detallesDeNota, tituloDeNota } from '../../composables/notas/detalles-de-nota';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { RouterLink } from 'vue-router';
import { destinoDeOrigenDelPago } from '../../composables/movimientos/origen-y-causa';
import { esDeSoloLectura } from '../../composables/movimientos/estado-de-reversion';
import { insigniaDeNota, moduloInactivoQueEspera, ofreceMarcar } from '../../composables/notas/marca-de-nota';
import { destinosDeLigas } from '../../composables/movimientos/ligas-de-movimiento';
import type { Movimiento } from '../../servicios/movimientos.api';

/**
 * La tarjeta de una nota. «Editar», «Anular», «Eliminar», «Marcar» y «Desmarcar» aparecen solo si el servidor dice
 * que se puede; lo revertido y los inversos se ven, con su marca, pero ya no se tocan. Lo que generó o tiene ligado
 * otro módulo se explica, con la salida y el enlace a su ficha si el usuario la puede ver.
 */
const props = defineProps<{ registro: Movimiento; conAsignar?: boolean }>();
const emit = defineEmits<{ editar: []; anular: []; eliminar: []; marcar: []; desmarcar: []; asignar: [] }>();

const sesion = usarSesion();
const insignia = computed(() => insigniaDeNota(props.registro));
const bloqueada = computed(() => moduloInactivoQueEspera(props.registro, sesion.moduloActivo) !== null);
const acceso = { moduloActivo: sesion.moduloActivo, puede: sesion.puede };
const destinos = computed(() => destinosDeLigas(props.registro.ligas, acceso));
const conMarcar = computed(() => ofreceMarcar(props.registro, sesion.moduloActivo('cuentas-por-pagar')));
</script>

<template>
  <TarjetaDeRegistro
    :titulo="tituloDeNota(registro)"
    :detalles="detallesDeNota(registro, acceso)"
    permiso="bancos.notas.editar"
    :insignia="insignia"
    :solo-lectura="esDeSoloLectura(registro)"
    :sin-editar="!registro.puedeCorregir || bloqueada"
    @editar="emit('editar')"
  >
    <template #destacado>
      <p class="text-sm font-semibold" :class="CLASE_DE_TIPO[registro.tipo as 'credito' | 'debito']">
        {{ SIGNO_DE_TIPO[registro.tipo as 'credito' | 'debito'] }} {{ formatearMonto(registro.monto, registro.moneda) }}
      </p>
      <RouterLink
        v-if="destinoDeOrigenDelPago(registro) && sesion.puede('cuentas-por-pagar.pagos.ver')"
        :to="destinoDeOrigenDelPago(registro)!"
        class="text-xs font-medium underline underline-offset-2"
      >
        Ver en Cuentas por pagar
      </RouterLink>
      <RouterLink
        v-for="destino in destinos"
        :key="destino.texto"
        :to="destino.to"
        class="mr-3 inline-block text-xs font-medium underline underline-offset-2"
      >
        {{ destino.texto }}
      </RouterLink>
    </template>
    <template #acciones-extra>
      <BotonBase v-if="conAsignar" variante="fantasma" pequeno @click="emit('asignar')">De quién es</BotonBase>
      <BotonBase v-if="conMarcar" v-permiso="'bancos.notas.editar'" variante="fantasma" pequeno @click="emit('marcar')">
        Marcar
      </BotonBase>
      <BotonBase
        v-if="registro.puedeDesmarcar && !bloqueada"
        v-permiso="'bancos.notas.editar'"
        variante="fantasma"
        pequeno
        @click="emit('desmarcar')"
      >
        Desmarcar
      </BotonBase>
      <BotonBase
        v-if="registro.puedeAnular && !bloqueada"
        v-permiso="'bancos.notas.anular'"
        variante="fantasma"
        pequeno
        @click="emit('anular')"
      >
        Anular
      </BotonBase>
      <BotonBase
        v-if="registro.puedeEliminar && !bloqueada"
        v-permiso="'bancos.notas.eliminar'"
        variante="fantasma"
        pequeno
        @click="emit('eliminar')"
      >
        Eliminar
      </BotonBase>
    </template>
  </TarjetaDeRegistro>
</template>
