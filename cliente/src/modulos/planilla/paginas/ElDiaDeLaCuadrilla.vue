<script setup lang="ts">
import { useRouter } from 'vue-router';
import { UsersRound } from 'lucide-vue-next';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AvisoDeBorrador from '../componentes/dia/AvisoDeBorrador.vue';
import AvisoDeFallo from '../componentes/dia/AvisoDeFallo.vue';
import EncabezadoDelDia from '../componentes/dia/EncabezadoDelDia.vue';
import FormularioDelDia from '../componentes/dia/FormularioDelDia.vue';
import ResultadoDelDia from '../componentes/dia/ResultadoDelDia.vue';
import { usarPantallaDelDia } from '../composables/dia/usar-pantalla-del-dia';
import { VENTANAS_PLANILLA } from '../textos';

const pantallaDelDia = usarPantallaDelDia();
const { cuadrillas, cargandoCuadrillas, cuadrillaId, fecha, pantalla, cargando, fallo, borrador, envio } =
  pantallaDelDia;
const { siguiente, puedeCrearCuadrillas, recargar, encabezadoBloqueado } = pantallaDelDia;
const { falloCuadrillas, recargarCuadrillas } = pantallaDelDia;
const router = useRouter();
const textos = VENTANAS_PLANILLA.diaDeCuadrilla;
const nota = 'rounded-2xl bg-trigo-300/30 p-4 text-sm dark:bg-trigo-500/10';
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
    <EstadoVacio
      v-else-if="!cuadrillas.length"
      :icono="UsersRound"
      titulo="Todavía no hay cuadrillas"
      descripcion="El día se anota por cuadrilla: es el grupo que trabaja junto."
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
      <p v-if="!cuadrillaId" :class="nota">Elija la cuadrilla para ver quién vino.</p>
      <p v-else-if="cargando" class="text-sm text-tierra-600" role="status">Cargando el día…</p>
      <AvisoDeFallo v-else-if="fallo" :mensaje="fallo" @reintentar="recargar" />
      <ResultadoDelDia
        v-else-if="envio.resultado.value"
        :resultado="envio.resultado.value"
        :siguiente="siguiente"
        @seguir="fecha = $event"
      />
      <template v-else-if="pantalla">
        <p v-if="pantalla.diaId" :class="nota" role="status">
          Este día ya está anotado. Cambie la fecha o la cuadrilla. Corregirlo desde aquí todavía no está disponible:
          avise a la oficina.
        </p>
        <p v-else-if="pantalla.hayJornada" :class="nota" role="status">
          Esa cuadrilla ya tiene gente anotada ese día como jornada. Pida a la oficina que lo revise.
        </p>
        <AvisoDeBorrador
          v-else-if="borrador.ofrecido.value"
          :guardado-en="borrador.ofrecido.value.guardadoEn"
          @seguir="borrador.seguir"
          @empezar="borrador.empezarDeNuevo"
        />
        <FormularioDelDia v-else :pantalla="pantallaDelDia" />
      </template>
    </template>
  </div>
</template>
