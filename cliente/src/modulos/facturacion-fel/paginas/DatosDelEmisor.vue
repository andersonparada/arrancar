<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import ListaDeResoluciones from '../componentes/ListaDeResoluciones.vue';
import VentanaDeCierreDeResolucion from '../componentes/VentanaDeCierreDeResolucion.vue';
import VentanaDeResolucion from '../componentes/VentanaDeResolucion.vue';
import { usarEmisor } from '../composables/usar-emisor';
import { AYUDA_FACTURACION_FEL } from '../ayuda';
import { VENTANAS_FACTURACION_FEL } from '../textos';

const ventana = VENTANAS_FACTURACION_FEL.emisor;
const sesion = usarSesion();
const { emisor, registradas, cargando, correoDeCopia, erroresDelCorreo, guardando, ...acciones } = usarEmisor();
const { alta, cierre, enviando, errores, abrirAlta, abrirCierre, registrar, cerrar } = acciones.resoluciones;
</script>

<template>
  <div class="flex flex-col gap-6">
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="AYUDA_FACTURACION_FEL.emisor"
    />
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <template v-else>
      <TarjetaBase class="flex flex-col gap-4">
        <CampoInterruptor
          v-if="sesion.esSuperacceso"
          :model-value="emisor.esDePractica"
          etiqueta="Empresa de práctica"
          descripcion="Solo para enseñar el sistema: factura con el certificador simulado."
          @update:model-value="acciones.marcarPractica"
        />
        <p v-if="emisor.esDePractica" class="text-sm font-semibold text-red-700 dark:text-red-400">
          PRÁCTICA: SIN VALIDEZ FISCAL
        </p>
        <CampoTexto
          v-model="correoDeCopia"
          etiqueta="Correo que recibe copia"
          tipo="email"
          :error="erroresDelCorreo.correoDeCopia"
        />
        <div v-permiso="'facturacion-fel.datos-del-emisor.editar'" class="text-right">
          <BotonBase :cargando="guardando" @click="acciones.guardarCorreo">Guardar</BotonBase>
        </div>
      </TarjetaBase>

      <section class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-semibold">Resoluciones de la SAT</h2>
          <span v-permiso="'facturacion-fel.datos-del-emisor.editar'">
            <BotonBase :icono="Plus" pequeno @click="abrirAlta">Nueva resolución</BotonBase>
          </span>
        </div>
        <ListaDeResoluciones :resoluciones="registradas" @cerrar="abrirCierre" />
      </section>
    </template>

    <VentanaDeResolucion v-model="alta" :errores="errores" :enviando="enviando" @guardar="registrar" />
    <VentanaDeCierreDeResolucion v-model="cierre" :errores="errores" :enviando="enviando" @guardar="cerrar" />
  </div>
</template>
