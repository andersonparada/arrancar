<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { volverAInicio } from '../acceso/volver-a-inicio';
import { usarAvisos } from '../almacenes/avisos';
import { usarSesion } from '../almacenes/sesion';
import { opcionesDeEmpresa } from '../utilidades/opciones-de-empresa';
import CampoSelector from './CampoSelector.vue';

const sesion = usarSesion();
const avisos = usarAvisos();
const router = useRouter();

const opciones = computed(() => opcionesDeEmpresa(sesion.empresasDisponibles));

async function cambiar(empresaId: string | undefined): Promise<void> {
  if (!empresaId || empresaId === sesion.empresa?.id) return;
  try {
    await sesion.cambiarEmpresa(empresaId);
    await volverAInicio(router);
    avisos.info(`Trabajando en ${sesion.empresa?.nombre}`);
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo cambiar de empresa.');
  }
}
</script>

<template>
  <CampoSelector
    :model-value="sesion.empresa?.id ?? ''"
    etiqueta="Empresa activa"
    ocultar-etiqueta
    variante="marca"
    texto-vacio="Elija una empresa"
    :opciones="opciones"
    @update:model-value="cambiar"
  />
</template>
