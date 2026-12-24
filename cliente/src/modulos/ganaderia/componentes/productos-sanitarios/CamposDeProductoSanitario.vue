<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  OPCIONES_DE_TIPO,
  OPCIONES_DE_UNIDAD_DE_DOSIS,
} from '../../composables/productos-sanitarios/edicion-de-producto-sanitario';
import type { EdicionDeProductoSanitario } from '../../composables/productos-sanitarios/edicion-de-producto-sanitario';

/** Los campos del producto sanitario; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string>; articulos: OpcionDeRegistro[] }>();
const edicion = defineModel<EdicionDeProductoSanitario>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.tipo"
      etiqueta="Tipo"
      :opciones="opcionesDeLista(OPCIONES_DE_TIPO, false)"
      requerido
      :error="errores.tipo"
    />
    <CampoTexto v-model="edicion.principioActivo" etiqueta="Principio activo" :error="errores.principioActivo" />
    <CampoNumero
      v-model="edicion.diasDeRetiroDeLeche"
      etiqueta="Días de retiro de leche"
      ayuda="Días sin ordeñar para consumo o venta después de aplicarlo. Si no hay retiro, escriba 0."
      requerido
      :error="errores.diasDeRetiroDeLeche"
    />
    <CampoNumero
      v-model="edicion.diasDeRetiroDeCarne"
      etiqueta="Días de retiro de carne"
      ayuda="Días sin vender ni sacrificar el animal para carne. Si no hay retiro, escriba 0."
      requerido
      :error="errores.diasDeRetiroDeCarne"
    />
    <CampoNumero
      v-model="edicion.dosisSugerida"
      etiqueta="Dosis sugerida"
      ayuda="Si la escribe, elija también su unidad."
      paso="any"
      :error="errores.dosisSugerida"
    />
    <CampoSelector
      v-model="edicion.unidadDeDosis"
      etiqueta="Unidad de dosis"
      :opciones="opcionesDeLista(OPCIONES_DE_UNIDAD_DE_DOSIS, true)"
      :error="errores.unidadDeDosis"
    />
    <CampoSelector
      v-if="articulos.length > 1"
      v-model="edicion.articuloId"
      etiqueta="Artículo de Inventarios"
      :opciones="articulos"
      :error="errores.articuloId"
    />
    <CampoInterruptor
      v-model="edicion.activo"
      etiqueta="Activo"
      descripcion="Un producto inactivo ya no se ofrece al registrar aplicaciones."
    />
  </div>
</template>
