<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { usarInteresesDelCliente } from '../../composables/intereses/usar-intereses-del-cliente';
import VentanaDeMotivo from '../VentanaDeMotivo.vue';
import VentanaDeDocumentacion from './VentanaDeDocumentacion.vue';
import VentanaDePacto from './VentanaDePacto.vue';

/** Las ventanas de la página de intereses de un cliente. */
defineProps<{ pantalla: ReturnType<typeof usarInteresesDelCliente> }>();
</script>

<template>
  <VentanaDeDocumentacion
    :model-value="pantalla.documentacion.edicion"
    :documentacion="pantalla.documentacion"
    :documentos="pantalla.intereses.datos?.documentos ?? []"
  />
  <VentanaDePacto :registro="pantalla.pactos.registro" :referencia="pantalla.referencia" />
  <VentanaDeMotivo
    :model-value="pantalla.condonacion.edicion"
    :abierta="pantalla.condonacion.abierta"
    titulo="Condonar interés"
    resumen="El cliente deja de deber este interés. No se puede deshacer."
    texto-del-boton="Condonar"
    :enviando="pantalla.condonacion.enviando"
    :errores="pantalla.condonacion.errores"
    @cerrar="pantalla.condonacion.cerrar"
    @guardar="pantalla.condonacion.guardar"
  >
    <CampoTexto
      :model-value="pantalla.condonacion.importe"
      etiqueta="Cuánto se condona"
      requerido
      :error="pantalla.condonacion.errores.importe"
      @update:model-value="pantalla.condonacion.escribirImporte"
    />
  </VentanaDeMotivo>
  <VentanaDeMotivo
    :model-value="pantalla.pactos.termino.edicion"
    :abierta="pantalla.pactos.termino.abierta"
    titulo="Terminar el pacto"
    resumen="Deja de alcanzar a las ventas desde hoy. Las anteriores siguen como estaban."
    texto-del-boton="Terminar"
    :enviando="pantalla.pactos.termino.enviando"
    :errores="pantalla.pactos.termino.errores"
    @cerrar="pantalla.pactos.termino.cerrar"
    @guardar="pantalla.pactos.termino.guardar"
  />
</template>
