<script setup lang="ts">
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import ListaDeDocumentosPorCobrar from '../componentes/ListaDeDocumentosPorCobrar.vue';
import { usarContrasenaDelCliente } from '../composables/usar-contrasena-del-cliente';
import { usarListaDeDocumentos } from '../composables/usar-lista-de-documentos';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

/** «Por cobrar»: lo que los clientes deben, con filtros y la contraseña del cliente por lote. */
const ventana = VENTANAS_CUENTAS_POR_COBRAR.documentos;
const { puede } = usarSesion();
const lista = usarListaDeDocumentos(() => undefined);
const contrasena = usarContrasenaDelCliente(lista.documentos, lista.recargar);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <ListaDeDocumentosPorCobrar
      :lista="lista"
      :contrasena="contrasena"
      :puede-anotar="puede('cuentas-por-cobrar.documentos.editar')"
      mostrar-cliente
    />
  </div>
</template>
