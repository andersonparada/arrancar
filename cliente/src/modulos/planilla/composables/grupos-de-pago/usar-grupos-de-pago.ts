import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiGruposDePago, type GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { apiReferenciasDePlanilla, type LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';
import { nombresPorId } from '../trabajadores/referencias-de-trabajadores';
import { datosDeGrupoDePago, edicionDe, type EdicionDeGrupoDePago } from './edicion-de-grupo-de-pago';

const SIN_REGISTROS: GrupoDePago[] = [];
const SIN_LOCALIDADES: LocalidadParaElegir[] = [];

const guardarGrupoDePago = (edicion: EdicionDeGrupoDePago) =>
  edicion.id
    ? apiGruposDePago.actualizar(edicion.id, datosDeGrupoDePago(edicion))
    : apiGruposDePago.crear(datosDeGrupoDePago(edicion));

/** La ventana de los grupos de pago: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeGruposDePago(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeGrupoDePago>({ ...edicionDe(), abierta: false });

  function abrir(grupoDePago?: GrupoDePago): void {
    edicion.value = edicionDe(grupoDePago);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarGrupoDePago(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Grupo de pago registrado.' : 'Grupo de pago actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Eliminar un grupo de pago: confirma y, si el servidor lo rechaza (tiene trabajadores o planillas), muestra por qué. */
async function eliminarGrupoDePago(grupo: GrupoDePago): Promise<boolean> {
  const avisos = usarAvisos();
  const confirmado = await avisos.confirmar({
    titulo: 'Eliminar grupo de pago',
    mensaje: `¿Eliminar el grupo «${grupo.nombre}»? No se puede deshacer. Si ya tiene trabajadores o planillas el sistema no lo permite: en ese caso inactívelo desde «Editar».`,
    textoConfirmar: 'Eliminar',
    peligroso: true,
  });
  if (!confirmado) return false;
  try {
    await apiGruposDePago.eliminar(grupo.id);
    avisos.exito('Grupo de pago eliminado.');
    return true;
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo eliminar el grupo de pago.');
    return false;
  }
}

/** Las localidades para el selector del grupo, solo si el usuario las ve. */
function usarLocalidadesDelGrupo() {
  const puede = usarSesion().puede('empresas.localidades.ver');
  const { datos } = usarCarga(
    async () => (puede ? apiReferenciasDePlanilla.localidades() : SIN_LOCALIDADES),
    SIN_LOCALIDADES,
    'No se pudieron cargar las localidades.',
  );
  return {
    localidades: datos,
    puedeVerLocalidades: puede,
    nombresDeLocalidades: computed(() => nombresPorId(datos.value)),
  };
}

/** Los grupos de pago de la empresa: listarlos, registrarlos, editarlos y eliminarlos; con las localidades si el usuario las ve. */
export function usarGruposDePago() {
  const lista = usarCarga(() => apiGruposDePago.listar(), SIN_REGISTROS, 'No se pudieron cargar los grupos de pago.');
  const { cargar } = lista;

  return {
    registros: lista.datos,
    cargando: lista.cargando,
    cargar,
    diasDeLaSemana: Number(usarSesion().config('planilla.septimo.dias_de_la_semana', 6)),
    ...usarLocalidadesDelGrupo(),
    intercambio: usarIntercambio(apiGruposDePago.intercambio, cargar),
    eliminar: async (grupo: GrupoDePago): Promise<void> => {
      if (await eliminarGrupoDePago(grupo)) await cargar();
    },
    ...usarVentanaDeGruposDePago(cargar),
  };
}
