<script setup lang="ts">
import { SearchX, SlidersHorizontal } from 'lucide-vue-next';
import { computed } from 'vue';
import { usarSesion } from '../almacenes/sesion';
import BotonBase from '../componentes/BotonBase.vue';
import CampoTexto from '../componentes/CampoTexto.vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import EstadoVacio from '../componentes/EstadoVacio.vue';
import ListaDeVariablesPorModulo from '../componentes/configuracion/ListaDeVariablesPorModulo.vue';
import SelectorDeModulosDeConfiguracion from '../componentes/configuracion/SelectorDeModulosDeConfiguracion.vue';
import { usarConfiguracion } from '../composables/configuracion/usar-configuracion';
import { usarVistaDeConfiguracion } from '../composables/configuracion/usar-vista-de-configuracion';
import { TEXTOS_CONFIGURACION, VENTANAS_CORE } from '../textos';

const sesion = usarSesion();
const { variables, borradores, guardando, guardar, restablecer } = usarConfiguracion();
const { busqueda, modulos, coincidencias, visibles, moduloActual, elegirModulo, verTodos } =
  usarVistaDeConfiguracion(variables);
const puedeGestionar = sesion.puede('configuracion.gestionar');
const cuentas = computed(() => Object.fromEntries(coincidencias.value.map((m) => [m.clave, m.total])));
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_CORE.configuracion.titulo"
      :descripcion="VENTANAS_CORE.configuracion.descripcion(sesion.empresa?.nombre ?? '')"
    />

    <EstadoVacio v-if="!variables.length" :icono="SlidersHorizontal" titulo="Sin variables de configuración" />
    <div v-else class="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside class="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <CampoTexto
          v-model="busqueda"
          tipo="search"
          sin-correccion
          :etiqueta="TEXTOS_CONFIGURACION.buscar"
          :ayuda="TEXTOS_CONFIGURACION.ayudaBuscar"
        />
        <SelectorDeModulosDeConfiguracion
          :modulos="modulos"
          :coincidencias="cuentas"
          :actual="moduloActual"
          @elegir="elegirModulo"
        />
      </aside>
      <div class="min-w-0">
        <EstadoVacio
          v-if="!visibles.length"
          :icono="SearchX"
          :titulo="TEXTOS_CONFIGURACION.sinResultados"
          :descripcion="TEXTOS_CONFIGURACION.sinResultadosAyuda"
        >
          <BotonBase variante="secundario" @click="verTodos">{{ TEXTOS_CONFIGURACION.verTodos }}</BotonBase>
        </EstadoVacio>
        <ListaDeVariablesPorModulo
          v-else
          v-model="borradores"
          :modulos="visibles"
          :puede-gestionar="puedeGestionar"
          :ocupado="guardando"
          @guardar="guardar"
          @restablecer="restablecer"
        />
      </div>
    </div>
  </div>
</template>
