<script setup lang="ts">
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { AYUDA_PRODUCCION } from '../ayuda';
import FormularioDeLoteNuevo from '../componentes/lotes/FormularioDeLoteNuevo.vue';
import LoteGuardado from '../componentes/lotes/LoteGuardado.vue';
import SinDatosParaElLote from '../componentes/lotes/SinDatosParaElLote.vue';
import { usarHiceUnLote } from '../composables/lotes/usar-hice-un-lote';
import { VENTANAS_PRODUCCION } from '../textos';

const ventana = VENTANAS_PRODUCCION.hiceUnLote;
const lote = usarHiceUnLote();
const { opciones, cargando, fallo, edicion, guardado } = lote;
const router = useRouter();
const sesion = usarSesion();
const volver = sesion.puede('produccion.ordenes.ver')
  ? { texto: `Volver a ${VENTANAS_PRODUCCION.lotes.titulo}`, ruta: { name: 'produccion.lotes' } }
  : undefined;
const verElLote = () => router.push({ name: 'produccion.lotes.ficha', params: { ordenId: guardado.value!.orden.id } });
const aprobarLaPerdida = (ajusteId: string) => router.push({ name: 'inventarios.ajustes.ficha', params: { ajusteId } });
</script>

<template>
  <div class="mx-auto max-w-xl">
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :volver="volver"
      :ayuda="AYUDA_PRODUCCION.hiceUnLote"
    />
    <p v-if="cargando && !opciones.hoy" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="fallo" class="text-sm text-red-700 dark:text-red-400" role="alert">
      No se pudieron traer las recetas. Revise su conexión y vuelva a abrir la pantalla.
    </p>
    <LoteGuardado
      v-else-if="guardado"
      :lote="guardado.orden"
      :avisos="guardado.avisos"
      :puede-ver="sesion.puede('produccion.ordenes.ver')"
      @otro="lote.otro"
      @ver="verElLote"
      @aprobar="aprobarLaPerdida"
    />
    <SinDatosParaElLote v-else-if="!opciones.recetas.length || !opciones.bodegas.length" :opciones="opciones" />
    <FormularioDeLoteNuevo v-else v-model="edicion" :lote="lote" />
  </div>
</template>
