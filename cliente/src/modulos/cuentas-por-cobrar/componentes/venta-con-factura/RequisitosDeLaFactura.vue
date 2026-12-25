<script setup lang="ts">
import { computed } from 'vue';
import AvisoDeRequisito from '@/modulos/core/componentes/AvisoDeRequisito.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { comoAbrirElTurno } from '../../composables/reglas-del-mostrador';

/** Lo que falta antes de poder registrar una factura, con adónde ir a resolverlo. */
defineProps<{
  inscrita: boolean;
  hayCajas: boolean;
  hayLocalidades: boolean;
  hayProductos: boolean;
  sinTurno: boolean;
  sinPermisoDeDirecta: boolean;
  /** Por qué el régimen de la empresa no admite facturar en la fecha escrita. */
  sinTipos: string | null;
}>();
defineEmits<{ revisar: [] }>();
const sesion = usarSesion();
const rutaDeLaEmpresa = computed(() =>
  sesion.empresa && sesion.puede('empresas.empresas.editar') ? `/empresas/${sesion.empresa.id}` : undefined,
);
const puedeAbrirTurno = computed(() => sesion.puede('cuentas-por-cobrar.turnos.abrir'));
</script>

<template>
  <div class="space-y-3">
    <AvisoDeRequisito
      v-if="!inscrita"
      mensaje="Para vender con factura, registre primero el NIT y el régimen de la empresa en Empresas."
      quien-lo-hace="cuenta"
    />
    <AvisoDeRequisito
      v-if="sinTipos"
      :mensaje="sinTipos"
      :ruta="rutaDeLaEmpresa"
      texto-del-enlace="Ir a la empresa"
      quien-lo-hace="cuenta"
    />
    <AvisoDeRequisito v-if="!hayCajas" mensaje="No tiene ninguna caja asignada." quien-lo-hace="cuenta" />
    <AvisoDeRequisito
      v-if="!hayLocalidades"
      mensaje="No hay localidades que usted pueda usar: cree una (el lugar donde emite la factura) o pida acceso."
      :ruta="sesion.puede('empresas.localidades.crear') ? '/empresas/localidades/nuevo' : undefined"
      texto-del-enlace="Crear una localidad"
      quien-lo-hace="cuenta"
    />
    <AvisoDeRequisito
      v-if="!hayProductos"
      mensaje="No hay productos para vender: créelos en Productos, con su concepto de ingreso."
      ruta="/cuentas-por-cobrar/productos"
      texto-del-enlace="Ir a Productos"
    />
    <AvisoDeRequisito
      v-if="sinPermisoDeDirecta"
      mensaje="Esta caja es directa (sin turno) y usted no tiene permiso para vender en ella: elija otra caja o pídalo."
      quien-lo-hace="cuenta"
    />
    <template v-if="sinTurno">
      <AvisoDeRequisito :mensaje="comoAbrirElTurno(puedeAbrirTurno)" />
      <button type="button" class="text-sm font-medium underline" @click="$emit('revisar')">Revisar de nuevo</button>
    </template>
  </div>
</template>
