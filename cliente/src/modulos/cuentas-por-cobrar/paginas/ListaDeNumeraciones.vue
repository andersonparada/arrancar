<script setup lang="ts">
import { Hash, ListOrdered, Plus, Power, Replace } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeNumeracion from '../componentes/numeraciones/VentanaDeNumeracion.vue';
import VentanaDeNumeroInicial from '../componentes/numeraciones/VentanaDeNumeroInicial.vue';
import VentanaDeReemplazo from '../componentes/numeraciones/VentanaDeReemplazo.vue';
import { detallesDeNumeracion } from '../composables/numeraciones/detalles-de-numeracion';
import { usarNumeraciones } from '../composables/numeraciones/usar-numeraciones';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.numeraciones;
const PERMISOS_DE_INTERCAMBIO = { exportar: 'cuentas-por-cobrar.numeraciones.exportar' };
const { registros, cargando, intercambio, ...resto } = usarNumeraciones();
const { edicion, enviando, errores, abrir, guardar, eliminar, alternarActiva } = resto;
const { reemplazo, enviandoReemplazo, erroresDeReemplazo, abrirReemplazo, guardarReemplazo } = resto;
const { inicial, enviandoInicial, erroresDeInicial, abrirNumeroInicial, guardarNumeroInicial } = resto;
const { opcionesDeForma, opcionesDeCaja, hayCajas } = resto;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="intercambio.exportar" />
      <BotonBase v-permiso="'cuentas-por-cobrar.numeraciones.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="ListOrdered"
      titulo="Todavía no hay numeraciones"
      descripcion="Cada forma de venta crea su numeración general al registrarse. Aquí puede agregar otras: por caja o para los recibos."
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="registro.nombre"
          :detalles="detallesDeNumeracion(registro)"
          permiso="cuentas-por-cobrar.numeraciones.editar"
          permiso-eliminar="cuentas-por-cobrar.numeraciones.eliminar"
          eliminable
          :inactivo="!registro.activa"
          @editar="abrir(registro)"
          @eliminar="eliminar(registro)"
        >
          <template #acciones-extra>
            <span v-permiso="'cuentas-por-cobrar.numeraciones.editar'" class="contents">
              <BotonBase variante="fantasma" pequeno :icono="Power" @click="alternarActiva(registro)">
                {{ registro.activa ? 'Inactivar' : 'Reactivar' }}
              </BotonBase>
            </span>
            <span v-if="registro.activa" v-permiso="'cuentas-por-cobrar.numeraciones.crear'" class="contents">
              <span v-permiso="'cuentas-por-cobrar.numeraciones.editar'" class="contents">
                <BotonBase variante="fantasma" pequeno :icono="Replace" @click="abrirReemplazo(registro)">
                  Reemplazar
                </BotonBase>
              </span>
            </span>
            <span
              v-if="registro.activa && registro.proximoNumero !== null"
              v-permiso="'cuentas-por-cobrar.numeraciones.fijar-inicio'"
              class="contents"
            >
              <BotonBase variante="fantasma" pequeno :icono="Hash" @click="abrirNumeroInicial(registro)">
                Empezar en…
              </BotonBase>
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <VentanaDeNumeracion
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :opciones-de-forma="opcionesDeForma"
      :opciones-de-caja="opcionesDeCaja"
      :hay-cajas="hayCajas"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeReemplazo
      v-model="reemplazo"
      :errores="erroresDeReemplazo"
      :enviando="enviandoReemplazo"
      @cerrar="reemplazo.abierta = false"
      @guardar="guardarReemplazo"
    />
    <VentanaDeNumeroInicial
      v-model="inicial"
      :errores="erroresDeInicial"
      :enviando="enviandoInicial"
      @cerrar="inicial.abierta = false"
      @guardar="guardarNumeroInicial"
    />
  </div>
</template>
