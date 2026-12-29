<script setup lang="ts">
import { Link2, TriangleAlert } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import PropuestasDeEnlace from '../componentes/PropuestasDeEnlace.vue';
import ResumenDeEnlaces from '../componentes/ResumenDeEnlaces.vue';
import TarjetaDeRol from '../componentes/TarjetaDeRol.vue';
import { usarEnlaces } from '../composables/usar-enlaces';
import { usarPropuestasDeEnlace } from '../composables/usar-propuestas-de-enlace';
import { VENTANAS_CONTABILIDAD } from '../textos';

const sesion = usarSesion();
const puedeVerCuentas = sesion.puede('contabilidad.cuentas.ver');
const e = usarEnlaces(puedeVerCuentas);
const { propuestas, enviando, aceptar } = usarPropuestasDeEnlace(() => e.datos.value.roles, e.cargar);
const permisosDeExcel = { importar: 'contabilidad.enlaces.importar', exportar: 'contabilidad.enlaces.exportar' };
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_CONTABILIDAD.enlaces.titulo"
      :descripcion="VENTANAS_CONTABILIDAD.enlaces.descripcion"
    >
      <AccionesDeIntercambio
        :permisos="permisosDeExcel"
        @exportar="e.intercambio.exportar"
        @importar="e.intercambio.abrir"
      />
    </EncabezadoPagina>

    <EstadoVacio
      v-if="!e.cargando.value && e.fallo.value"
      :icono="TriangleAlert"
      titulo="No se pudieron traer los enlaces"
      descripcion="Revise su conexión e intente de nuevo. No se perdió nada."
    >
      <BotonBase @click="e.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <template v-else-if="!e.cargando.value">
      <ResumenDeEnlaces :pendientes="e.pendientes.value" :esperando="e.esperando.value" />
      <p v-if="!puedeVerCuentas" class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">
        Para elegir cuentas necesita el permiso de ver la nomenclatura.
      </p>
      <PropuestasDeEnlace :propuestas="propuestas" :enviando="enviando" @aceptar="aceptar" />
      <CampoInterruptor v-model="e.soloFaltantes.value" etiqueta="Mostrar solo lo que falta" class="mb-4 max-w-sm" />

      <EstadoVacio
        v-if="e.bloques.value.length === 0"
        :icono="Link2"
        :titulo="e.soloFaltantes.value ? 'No falta nada' : 'Sin roles que enlazar'"
        :descripcion="
          e.soloFaltantes.value
            ? 'Todos los roles tienen su cuenta.'
            : 'Los roles aparecen cuando la empresa tiene activos módulos que contabilizan.'
        "
      />
      <div v-for="bloque in e.bloques.value" :key="bloque.titulo ?? 'todos'">
        <h2 v-if="bloque.titulo" class="mb-3 text-xl font-semibold">{{ bloque.titulo }}</h2>
        <section v-for="grupo in bloque.grupos" :key="grupo.clave" class="mb-6" :aria-label="grupo.nombre">
          <h3 class="mb-3 text-lg font-semibold">{{ grupo.nombre }}</h3>
          <div class="space-y-3">
            <TarjetaDeRol
              v-for="rol in grupo.roles"
              :key="rol.rol"
              :rol="rol"
              :llaves="e.datos.value.llaves[rol.rol] ?? null"
              :cuentas="e.cuentas.value"
              :puede-editar="sesion.puede('contabilidad.enlaces.editar')"
              :ocupadas="e.ocupadas.value"
              @elegir="(fila, cuentaId) => e.elegir(rol, fila, cuentaId)"
              @quitar="(fila) => e.quitar(rol, fila)"
            />
          </div>
        </section>
      </div>
    </template>

    <VentanaDeImportacion
      :estado="e.intercambio.estado"
      titulo="Importar enlaces contables"
      @elegir="e.intercambio.elegir"
      @plantilla="e.intercambio.bajarPlantilla"
      @importar="e.intercambio.importar"
      @cerrar="e.intercambio.cerrar"
    />
  </div>
</template>
