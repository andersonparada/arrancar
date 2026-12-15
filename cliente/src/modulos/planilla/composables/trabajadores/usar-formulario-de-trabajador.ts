import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiTrabajadores, type FichaDeTrabajador } from '../../servicios/trabajadores.api';
import { condicionVacia, datosDeCondicion, type EdicionDeCondicion } from './edicion-de-condicion';
import {
  conContratoDelPuesto,
  datosDeRelacion,
  relacionNueva,
  type EdicionDeRelacion,
  type ModalidadTemporal,
} from './edicion-de-relacion';
import {
  afiliacionDelAlta,
  datosDeTrabajador,
  edicionDelTrabajador,
  pideDeclaracionDeMayoria,
  trabajadorNuevo,
  type EdicionDeTrabajador,
} from './edicion-de-trabajador';
import { avisarDeLaCondicion } from './usar-cambio-con-ventana';
import { usarCondicionEnEdicion } from './usar-condicion-en-edicion';
import { usarReferenciasDeTrabajadores } from './usar-referencias-de-trabajadores';
import type { Puesto } from '../../servicios/puestos.api';

/** Todo lo que se escribe en el formulario y con qué permisos. */
interface Escrito {
  trabajador: EdicionDeTrabajador;
  relacion: EdicionDeRelacion;
  condicion: EdicionDeCondicion;
  puesto: Puesto | null;
  verMontos: boolean;
  verCuenta: boolean;
}

/** Trae la ficha que se edita; si no se pudo traer, `fallo` evita guardar encima de algo que no se vio. */
function usarFichaCargada(trabajadorId: string | null, alTraer: (ficha: FichaDeTrabajador) => void) {
  const ficha = ref<FichaDeTrabajador | null>(null);
  const carga = usarCarga(
    async () => {
      if (!trabajadorId) return null;
      ficha.value = await apiTrabajadores.obtener(trabajadorId);
      alTraer(ficha.value);
      return ficha.value;
    },
    null,
    'No se pudo cargar al trabajador.',
  );
  return { ficha, ...carga };
}

/** El alta completa: ficha, afiliación, primera relación y primera condición. */
function altaCompleta({ trabajador, relacion, condicion, puesto, verMontos, verCuenta }: Escrito) {
  return apiTrabajadores.crear({
    trabajador: { ...datosDeTrabajador(trabajador, verCuenta), ...afiliacionDelAlta(trabajador) },
    relacion: datosDeRelacion(relacion),
    condicion: datosDeCondicion(condicion, puesto as Puesto, verMontos),
    ...(pideDeclaracionDeMayoria(trabajador) ? { declaraMayoriaDeEdad: trabajador.declaraMayoriaDeEdad } : {}),
  });
}

/** Guarda lo escrito (alta o edición) y reparte los errores del servidor por campo. */
function usarGuardado(trabajadorId: string | null, leer: () => Escrito) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  /** @returns La ficha guardada, o `null` si el servidor no la aceptó (los errores quedan en sus campos). */
  async function guardar(): Promise<FichaDeTrabajador | null> {
    const escrito = leer();
    if (!trabajadorId && !escrito.puesto) {
      errores.value = { 'condicion.puestoId': 'Elija el puesto de la persona: de él salen el pago y la jornada.' };
      return null;
    }
    let guardada: FichaDeTrabajador | null = null;
    const aceptado = await enviar(async () => {
      guardada = trabajadorId
        ? await apiTrabajadores.actualizar(trabajadorId, datosDeTrabajador(escrito.trabajador, escrito.verCuenta))
        : await altaCompleta(escrito);
    });
    if (!aceptado || !guardada) return null;
    avisos.exito(trabajadorId ? 'Datos actualizados.' : 'Trabajador registrado.');
    avisarDeLaCondicion(guardada);
    return guardada;
  }
  return { enviando, errores, guardar };
}

const permisosDelFormulario = () => ({
  verMontos: usarSesion().puede('planilla.montos.ver'),
  verCuenta: usarSesion().puede('planilla.trabajadores.cuenta-bancaria'),
});

/** Lo que se escribe en las tres secciones: la ficha, la relación y la condición. */
function usarLoEscrito() {
  const trabajador = ref(trabajadorNuevo());
  const relacion = ref(relacionNueva());
  const condicion = ref(condicionVacia());
  return { trabajador, relacion, condicion };
}

const valoresDe = (escrito: ReturnType<typeof usarLoEscrito>) => ({
  trabajador: escrito.trabajador.value,
  relacion: escrito.relacion.value,
  condicion: escrito.condicion.value,
});

/** Al elegir el puesto, el contrato sigue lo que propone: indefinido si es permanente y plazo fijo si es de temporada. */
function usarEleccionDelPuesto(
  relacion: Ref<EdicionDeRelacion>,
  enCondicion: ReturnType<typeof usarCondicionEnEdicion>,
) {
  const sesion = usarSesion();
  return (puestoId: string | null): void => {
    enCondicion.elegirPuesto(puestoId);
    const puesto = enCondicion.puesto.value;
    if (!puesto) return;
    const modalidad = sesion.config<ModalidadTemporal>('planilla.contratos.modalidad_temporal_predeterminada', 'hecho');
    relacion.value = conContratoDelPuesto(relacion.value, puesto, modalidad);
  };
}

/**
 * Registrar a una persona (ficha, primera relación y primera condición) o editar su ficha, en página completa. Sin id es
 * un trabajador nuevo. El puesto llena la condición; lo que la persona cambia se marca como ajustado.
 */
export function usarFormularioDeTrabajador(trabajadorId: string | null) {
  const permisos = permisosDelFormulario();
  const referencias = usarReferenciasDeTrabajadores();
  const escrito = usarLoEscrito();
  const cargada = usarFichaCargada(trabajadorId, (ficha) => {
    escrito.trabajador.value = edicionDelTrabajador(ficha.trabajador, permisos.verCuenta);
  });
  const enCondicion = usarCondicionEnEdicion(escrito.condicion, referencias, permisos.verMontos);
  const guardado = usarGuardado(trabajadorId, () => ({
    ...valoresDe(escrito),
    puesto: enCondicion.puesto.value,
    ...permisos,
  }));

  return {
    ...escrito,
    ...permisos,
    ...enCondicion,
    ...guardado,
    referencias,
    ficha: cargada.ficha,
    elegirPuesto: usarEleccionDelPuesto(escrito.relacion, enCondicion),
    cargando: computed(() => cargada.cargando.value || referencias.cargando.value),
    fallo: cargada.fallo,
  };
}
