<script setup lang="ts">
import { computed } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import AccionesDeReceta from '../componentes/recetas/AccionesDeReceta.vue';
import PreparadosYVendidos from '../componentes/recetas/PreparadosYVendidos.vue';
import VentanaDePublicacion from '../componentes/recetas/VentanaDePublicacion.vue';
import VersionDeReceta from '../componentes/recetas/VersionDeReceta.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { detallesDeReceta } from '../composables/recetas/detalles-de-receta';
import { usarFichaDeReceta } from '../composables/recetas/usar-ficha-de-receta';
import { VENTANAS_PRODUCCION } from '../textos';

const props = defineProps<{ recetaId: string }>();
// Sin el módulo de ventas no hay nada vendido que contar ni que descargar.
const seVende = usarSesion().moduloActivo('cuentas-por-cobrar');
const { registro, cargando, preparados, acciones, publicacion } = usarFichaDeReceta(props.recetaId);
const { publicando, vigenteDesde, ayuda, enviando, errores } = publicacion;
const conBorrador = computed(() => registro.value?.versiones.some((v) => v.estado === 'borrador') ?? false);
const volver = { texto: `Volver a ${VENTANAS_PRODUCCION.recetas.titulo}`, ruta: { name: 'produccion.recetas' } };
</script>

<template>
  <div v-if="registro" class="space-y-4">
    <EncabezadoPagina :titulo="registro.nombre" descripcion="Receta" :volver="volver">
      <InsigniaBase v-if="!registro.activa" tono="rojo">Inactiva</InsigniaBase>
      <AccionesDeReceta
        :receta="registro"
        :con-borrador="conBorrador"
        @publicar="publicacion.abrir"
        @cambiar-forma="acciones.cambiarForma"
        @cambiar-estado="acciones.cambiarEstado"
        @eliminar="acciones.eliminar"
      />
    </EncabezadoPagina>
    <DatosDelRegistro :detalles="detallesDeReceta(registro, seVende)" />
    <PreparadosYVendidos v-if="registro.seHace === 'al_vender' && preparados && seVende" :preparados="preparados" />
    <VersionDeReceta v-for="version in registro.versiones" :key="version.id" :version="version" />
    <VentanaDePublicacion
      v-model="vigenteDesde"
      :abierta="publicando"
      :nombre="registro.nombre"
      :al-vender="registro.seHace === 'al_vender'"
      :enviando="enviando"
      :error="errores.vigenteDesde"
      :ayuda="ayuda"
      @cerrar="publicando = false"
      @guardar="publicacion.publicar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Receta" :volver="volver" />
</template>
