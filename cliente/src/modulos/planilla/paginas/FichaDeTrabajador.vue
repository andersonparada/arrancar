<script setup lang="ts">
import { computed } from 'vue';
import { Pencil, Trash2, UserRoundCheck, UserRoundX } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import SeccionDeFaltas from '../componentes/faltas/SeccionDeFaltas.vue';
import SeccionDeDescuentos from '../componentes/descuentos/SeccionDeDescuentos.vue';
import AvisosDelTrabajador from '../componentes/trabajadores/AvisosDelTrabajador.vue';
import SeccionDeAfiliacion from '../componentes/trabajadores/SeccionDeAfiliacion.vue';
import SeccionDeRelaciones from '../componentes/trabajadores/SeccionDeRelaciones.vue';
import SeccionDeVacaciones from '../componentes/vacaciones/SeccionDeVacaciones.vue';
import SeccionDeProteccion from '../componentes/proteccion/SeccionDeProteccion.vue';
import VentanasDeProteccion from '../componentes/proteccion/VentanasDeProteccion.vue';
import VentanasDeLaFicha from '../componentes/trabajadores/VentanasDeLaFicha.vue';
import { terminacionAbierta } from '../composables/trabajadores/edicion-de-terminacion';
import { detallesDelTrabajador } from '../composables/trabajadores/detalles-de-trabajador';
import { usarProteccionDeMaternidad } from '../composables/proteccion/usar-proteccion-de-maternidad';
import { usarFichaDeTrabajador } from '../composables/trabajadores/usar-ficha-de-trabajador';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ trabajadorId: string }>();

const router = useRouter();
const sesion = usarSesion();
const ficha = usarFichaDeTrabajador(props.trabajadorId);
const puedeVerProteccion = sesion.puede('planilla.embarazo-y-lactancia.ver');
const proteccion = usarProteccionDeMaternidad(props.trabajadorId, puedeVerProteccion);
const trabajador = computed(() => ficha.ficha.value?.trabajador ?? null);
const puedeEditar = sesion.puede('planilla.trabajadores.editar');
/** Reingresar copia el puesto y exige ver montos (la condición lleva salario). */
const puedeReingresar = puedeEditar && sesion.puede('planilla.montos.ver') && sesion.puede('planilla.puestos.ver');
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.trabajadores.titulo}`, ruta: { name: 'planilla.trabajadores' } };

async function eliminar(): Promise<void> {
  if (await ficha.eliminar()) await router.push(volver.ruta);
}
</script>

<template>
  <p v-if="ficha.cargando.value && !trabajador" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!trabajador" titulo="Trabajador" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="trabajador.nombre" descripcion="Trabajador de la empresa" :volver="volver">
      <InsigniaBase v-if="!trabajador.activo" tono="rojo">Inactivo</InsigniaBase>
      <BotonBase
        v-permiso="'planilla.trabajadores.editar'"
        variante="secundario"
        :icono="Pencil"
        @click="router.push({ name: 'planilla.trabajadores.editar', params: { trabajadorId } })"
      >
        Editar
      </BotonBase>
      <template v-if="puedeEditar">
        <BotonBase
          v-if="ficha.relacionVigente.value"
          variante="secundario"
          :icono="UserRoundX"
          @click="ficha.terminar.abrir(terminacionAbierta())"
        >
          Terminar relación
        </BotonBase>
        <template v-else>
          <BotonBase v-if="puedeReingresar" variante="secundario" :icono="UserRoundCheck" @click="ficha.reingreso.abrir"
            >Reingresar</BotonBase
          >
          <BotonBase variante="secundario" @click="ficha.anularTerminacion">Anular la terminación</BotonBase>
        </template>
      </template>
      <BotonBase v-permiso="'planilla.trabajadores.eliminar'" variante="peligro" :icono="Trash2" @click="eliminar"
        >Eliminar</BotonBase
      >
    </EncabezadoPagina>

    <AvisosDelTrabajador :avisos="ficha.ficha.value?.avisos ?? []" />
    <DatosDelRegistro :detalles="detallesDelTrabajador(trabajador, ficha.nombres.value)" />
    <SeccionDeAfiliacion
      :trabajador="trabajador"
      :puede-editar="puedeEditar"
      @cambiar="ficha.abrirAfiliacion"
      @completar="ficha.abrirCompletar"
    />
    <SeccionDeRelaciones :ficha="ficha" />
    <template v-if="puedeVerProteccion">
      <SeccionDeProteccion :seccion="proteccion" :puede-registrar="ficha.relacionVigente.value !== null" />
      <VentanasDeProteccion :seccion="proteccion" />
    </template>
    <SeccionDeFaltas
      v-if="sesion.puede('planilla.novedades.ver')"
      :trabajador-id="trabajadorId"
      :nombre="trabajador.nombre"
    />
    <SeccionDeVacaciones
      v-if="sesion.puede('planilla.novedades.ver')"
      :trabajador-id="trabajadorId"
      :nombre="trabajador.nombre"
      :puede-registrar="ficha.relacionVigente.value !== null"
    />
    <SeccionDeDescuentos
      v-if="sesion.puede('planilla.descuentos.ver')"
      :trabajador-id="trabajadorId"
      :nombre="trabajador.nombre"
    />
    <VentanasDeLaFicha :ficha="ficha" />
  </div>
</template>
