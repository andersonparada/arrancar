<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDeCondicion from '../componentes/trabajadores/CamposDeCondicion.vue';
import CamposDePagoYAfiliacion from '../componentes/trabajadores/CamposDePagoYAfiliacion.vue';
import CamposDePersona from '../componentes/trabajadores/CamposDePersona.vue';
import CamposDeRelacion from '../componentes/trabajadores/CamposDeRelacion.vue';
import { erroresDeSeccion, erroresSinCampo } from '../composables/trabajadores/errores-por-seccion';
import { usarFormularioDeTrabajador } from '../composables/trabajadores/usar-formulario-de-trabajador';
import { VENTANAS_PLANILLA } from '../textos';

/** Alta y edición de la ficha en página completa; sin `trabajadorId` es una persona nueva con su relación y condición. */
const props = defineProps<{ trabajadorId?: string }>();

const router = useRouter();
const ventana = VENTANAS_PLANILLA.trabajadores;
const formulario = usarFormularioDeTrabajador(props.trabajadorId ?? null);
const { trabajador, relacion, condicion, referencias, errores } = formulario;
const esNuevo = !props.trabajadorId;
const puedeBuscar = usarSesion().puede('terceros.ver');
const deLaPersona = computed(() => erroresDeSeccion(errores.value, 'trabajador'));
const sueltos = computed(() => erroresSinCampo(errores.value, ['trabajador', 'relacion', 'condicion']));
const volver = props.trabajadorId
  ? {
      texto: 'Volver al trabajador',
      ruta: { name: 'planilla.trabajadores.ficha', params: { trabajadorId: props.trabajadorId } },
    }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'planilla.trabajadores' } };

/** Después de guardar se abre la ficha: ahí están los avisos de la persona. */
async function guardarYAbrir(): Promise<void> {
  const guardada = await formulario.guardar();
  if (guardada)
    await router.push({ name: 'planilla.trabajadores.ficha', params: { trabajadorId: guardada.trabajador.id } });
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardarYAbrir">
    <EncabezadoPagina :titulo="esNuevo ? ventana.nuevo : ventana.editar" :volver="volver" />

    <p v-if="formulario.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <TarjetaBase v-else-if="formulario.fallo.value">
      <p class="text-sm text-red-700 dark:text-red-300" role="alert">
        No se pudo cargar al trabajador, así que no se puede editar. Vuelva a la lista e intente de nuevo.
      </p>
    </TarjetaBase>
    <template v-else>
      <p v-for="mensaje in sueltos" :key="mensaje" class="text-sm text-red-700 dark:text-red-400" role="alert">
        {{ mensaje }}
      </p>
      <TarjetaBase>
        <h2 class="mb-3 text-base font-semibold">Datos de la persona</h2>
        <CamposDePersona
          v-model="trabajador"
          :errores="deLaPersona"
          :nombre="formulario.ficha.value?.trabajador.nombre"
          :puede-buscar="puedeBuscar"
        />
      </TarjetaBase>
      <TarjetaBase>
        <h2 class="mb-3 text-base font-semibold">{{ esNuevo ? 'Afiliación y forma de pago' : 'Forma de pago' }}</h2>
        <CamposDePagoYAfiliacion
          v-model="trabajador"
          :errores="deLaPersona"
          :con-afiliacion="esNuevo"
          :ver-cuenta="formulario.verCuenta"
        />
      </TarjetaBase>
      <template v-if="esNuevo">
        <TarjetaBase>
          <h2 class="mb-3 text-base font-semibold">Contrato</h2>
          <CamposDeRelacion v-model="relacion" :errores="erroresDeSeccion(errores, 'relacion')" />
        </TarjetaBase>
        <TarjetaBase>
          <h2 class="mb-1 text-base font-semibold">Cómo y dónde se le paga</h2>
          <p class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">
            Elija el puesto: él llena el pago, la jornada y los conceptos. Después puede ajustarlos para esta persona.
          </p>
          <CamposDeCondicion
            v-model="condicion"
            :errores="erroresDeSeccion(errores, 'condicion')"
            :puestos="referencias.puestos.value"
            :grupos="referencias.grupos.value"
            :localidades="referencias.localidades.value"
            :catalogo="referencias.catalogo.value"
            :puede-elegir="referencias.puedeElegir"
            :puesto="formulario.puesto.value"
            :diferencias="formulario.diferencias.value"
            :ver-montos="formulario.verMontos"
            @elegir-puesto="formulario.elegirPuesto"
            @volver-al-puesto="formulario.volverAlPuesto"
            @cambiar-tipo="formulario.cambiarTipoDePago"
          />
        </TarjetaBase>
      </template>
    </template>

    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase
        v-if="!formulario.fallo.value && !formulario.cargando.value"
        tipo="submit"
        :cargando="formulario.enviando.value"
      >
        Guardar
      </BotonBase>
    </div>
  </form>
</template>
