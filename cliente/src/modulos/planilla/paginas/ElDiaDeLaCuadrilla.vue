<script setup lang="ts">
import { RouterLink, useRouter } from 'vue-router';
import { UsersRound } from 'lucide-vue-next';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AvisoDeFallo from '../componentes/dia/AvisoDeFallo.vue';
import CuerpoDelDia from '../componentes/dia/CuerpoDelDia.vue';
import DiaDeCuadrillaCerrada from '../componentes/dia/DiaDeCuadrillaCerrada.vue';
import EncabezadoDelDia from '../componentes/dia/EncabezadoDelDia.vue';
import ResultadoDelDia from '../componentes/dia/ResultadoDelDia.vue';
import TiraDeLaSemana from '../componentes/dia/TiraDeLaSemana.vue';
import VentanaDeAnulacion from '../componentes/dia/VentanaDeAnulacion.vue';
import VentanaDeComparacion from '../componentes/dia/VentanaDeComparacion.vue';
import { usarPantallaDelDia } from '../composables/dia/usar-pantalla-del-dia';
import { hoyEnIso } from '../composables/labores/formatos';
import { vacioDeCuadrillas, veTodasLasCuadrillas } from '../composables/cuadrillas/vacio-de-cuadrillas';
import { VENTANAS_PLANILLA } from '../textos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

const pantallaDelDia = usarPantallaDelDia();
const { cuadrillas, cargandoCuadrillas, cuadrillaId, fecha, pantalla, cargando, fallo, envio } = pantallaDelDia;
const { siguiente, puedeCrearCuadrillas, recargar, encabezadoBloqueado, semana } = pantallaDelDia;
const { falloCuadrillas, recargarCuadrillas, anulacion, comparacion, recargarEntero } = pantallaDelDia;
const { diaCerrado, dejarElEnlace } = pantallaDelDia;
const router = useRouter();
const textos = VENTANAS_PLANILLA.diaDeCuadrilla;
const nota = 'rounded-2xl bg-trigo-300/30 p-4 text-sm dark:bg-trigo-500/10';
/** La fecha ya abierta se vuelve a traer: después de guardar muestra lo que quedó. */
const elegirDia = (dia: string) => (dia === fecha.value ? recargarEntero() : (fecha.value = dia));
const veTodas = veTodasLasCuadrillas(usarSesion().puede);
const vacio = vacioDeCuadrillas(veTodas, 'El día se anota por cuadrilla: es el grupo que trabaja junto.');
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion" />
    <p v-if="cargandoCuadrillas" class="text-sm text-tierra-600" role="status">Cargando…</p>
    <AvisoDeFallo
      v-else-if="falloCuadrillas"
      mensaje="No se pudieron traer las cuadrillas. Revise la señal."
      @reintentar="recargarCuadrillas"
    />
    <DiaDeCuadrillaCerrada v-else-if="diaCerrado" :dia="diaCerrado" @otro="dejarElEnlace" />
    <EstadoVacio
      v-else-if="!cuadrillas.length"
      :icono="UsersRound"
      v-bind="vacio"
      :accion="puedeCrearCuadrillas ? 'Crear una cuadrilla' : undefined"
      pedir-a="cuenta"
      @accion="router.push({ name: 'planilla.cuadrillas.nueva' })"
    />
    <template v-else>
      <EncabezadoDelDia
        v-model:cuadrilla-id="cuadrillaId"
        v-model:fecha="fecha"
        :cuadrillas="cuadrillas"
        :bloqueado="encabezadoBloqueado"
      />
      <RouterLink
        :to="{ name: 'planilla.dia.hoja', query: cuadrillaId ? { cuadrillaId } : {} }"
        class="inline-block text-sm font-medium text-campo-700 underline dark:text-campo-300"
      >
        Hoja semanal en blanco para imprimir
      </RouterLink>
      <TiraDeLaSemana v-if="semana.length" :dias="semana" :bloqueada="encabezadoBloqueado" @elegir="elegirDia" />
      <p v-if="!cuadrillaId" :class="nota">Elija la cuadrilla para ver quién vino.</p>
      <p v-else-if="!fecha" :class="nota" role="status">Falta la fecha: elija el día que va a anotar.</p>
      <AvisoDeFallo
        v-else-if="fecha > hoyEnIso()"
        mensaje="Ese día todavía no llega."
        accion="Ir a hoy"
        @reintentar="fecha = hoyEnIso()"
      />
      <p v-else-if="cargando" class="text-sm text-tierra-600" role="status">Cargando el día…</p>
      <AvisoDeFallo v-else-if="fallo" :mensaje="fallo" @reintentar="recargar()" />
      <ResultadoDelDia
        v-else-if="envio.resultado.value"
        :resultado="envio.resultado.value"
        :siguiente="siguiente"
        @seguir="fecha = $event"
        @abrir="recargarEntero"
      />
      <CuerpoDelDia v-else-if="pantalla" :pantalla="pantallaDelDia" />
    </template>
    <VentanaDeAnulacion
      v-model="anulacion.motivo.value"
      :abierta="anulacion.abierta.value"
      :resumen="anulacion.resumen.value"
      :enviando="anulacion.enviando.value"
      :errores="anulacion.errores.value"
      @anular="anulacion.anular"
      @cerrar="anulacion.cerrar"
    />
    <VentanaDeComparacion
      :dia="comparacion.comparado.value"
      @cerrar="comparacion.cerrar"
      @corregir="comparacion.corregir"
    />
  </div>
</template>
