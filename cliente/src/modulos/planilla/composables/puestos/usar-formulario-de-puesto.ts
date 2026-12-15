import { computed, onMounted, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConceptos, type Concepto } from '../../servicios/conceptos.api';
import { apiDatosPatronales } from '../../servicios/datos-patronales.api';
import { apiPuestos, type DepartamentoParaPuesto, type Puesto } from '../../servicios/puestos.api';
import { datosDePuesto, edicionDe, edicionNueva, type EdicionDePuesto } from './edicion-de-puesto';
import { usarCambioDeTipoDePago } from './usar-cambio-de-tipo-de-pago';

const SIN_DEPARTAMENTOS: DepartamentoParaPuesto[] = [];
const SIN_CONCEPTOS: Concepto[] = [];

/** Lo que se elige en listas: los departamentos y el catálogo de conceptos (cada uno solo si el usuario puede verlo). */
function usarListas() {
  const sesion = usarSesion();
  const departamentos = usarCarga(
    async () => (sesion.puede('empresas.departamentos.ver') ? apiPuestos.departamentos() : SIN_DEPARTAMENTOS),
    SIN_DEPARTAMENTOS,
    'No se pudieron cargar los departamentos.',
  );
  const conceptos = usarCarga(
    async () => (sesion.puede('planilla.conceptos.ver') ? apiConceptos.listar() : SIN_CONCEPTOS),
    SIN_CONCEPTOS,
    'No se pudieron cargar los conceptos.',
  );
  return {
    departamentos: departamentos.datos,
    catalogo: conceptos.datos,
    cargandoListas: computed(() => departamentos.cargando.value || conceptos.cargando.value),
  };
}

/** Trae el puesto que se edita; si no se pudo traer, `fallo` evita guardar encima de algo que no se vio. */
function usarPuestoCargado(puestoId: string | null, edicion: Ref<EdicionDePuesto>) {
  const puesto = ref<Puesto | null>(null);
  const { cargando, fallo } = usarCarga(
    async () => {
      if (!puestoId) return null;
      puesto.value = await apiPuestos.obtener(puestoId);
      edicion.value = edicionDe(puesto.value);
      return puesto.value;
    },
    null,
    'No se pudo cargar el puesto.',
  );
  return { puesto, cargando, fallo };
}

/** Un puesto nuevo propone la actividad que la empresa declaró en sus datos patronales, si el usuario puede verlos. */
function proponerLaActividad(edicion: Ref<EdicionDePuesto>, esNuevo: boolean): void {
  const sesion = usarSesion();
  if (!esNuevo || !sesion.puede('planilla.datos-patronales.ver')) return;
  onMounted(async () => {
    const datos = await apiDatosPatronales.obtener().catch(() => null);
    if (datos?.registrados && edicion.value.actividad === null) edicion.value.actividad = datos.actividadPredeterminada;
  });
}

/** Guarda lo escrito: crea o cambia según haya id, y reparte los errores del servidor por campo. */
function usarGuardado(edicion: Ref<EdicionDePuesto>, puestoId: string | null) {
  const avisos = usarAvisos();
  const verMontos = usarSesion().puede('planilla.montos.ver');
  const { enviando, errores, enviar } = usarFormulario();

  /** @returns El puesto guardado, o `null` si el servidor no lo aceptó. */
  async function guardar(): Promise<Puesto | null> {
    let guardado: Puesto | null = null;
    const datos = datosDePuesto(edicion.value, verMontos);
    const aceptado = await enviar(async () => {
      guardado = puestoId ? await apiPuestos.actualizar(puestoId, datos) : await apiPuestos.crear(datos);
    });
    if (aceptado) avisos.exito(puestoId ? 'Puesto actualizado.' : 'Puesto registrado.');
    return guardado;
  }

  return { enviando, errores, guardar, verMontos };
}

/** Registrar un puesto o editarlo en página completa; sin id es nuevo. */
export function usarFormularioDePuesto(puestoId: string | null) {
  const edicion = ref<EdicionDePuesto>(edicionNueva(null));
  const listas = usarListas();
  const { puesto, cargando, fallo } = usarPuestoCargado(puestoId, edicion);
  proponerLaActividad(edicion, puestoId === null);

  const cambioDeTipo = usarCambioDeTipoDePago(edicion, puestoId === null);

  return {
    ...usarGuardado(edicion, puestoId),
    cambiarTipoDePago: cambioDeTipo.cambiarTipoDePago,
    proponiendo: cambioDeTipo.proponiendo,
    /** Al editar, lo que calculó el servidor para el puesto guardado; en uno nuevo, lo que propone para el tipo de pago. */
    deSistema: computed(() => puesto.value?.conceptosDeSistema ?? cambioDeTipo.deSistema.value),
    edicion,
    puesto,
    departamentos: listas.departamentos,
    catalogo: listas.catalogo,
    cargando: computed(() => cargando.value || listas.cargandoListas.value),
    fallo,
  };
}
