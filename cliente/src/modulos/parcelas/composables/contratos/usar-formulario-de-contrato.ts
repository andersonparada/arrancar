import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiContratos, type FichaDeContrato, type ParcelaDeContrato } from '../../servicios/contratos.api';
import { ajustarRentaALaClase, contratoNuevo, edicionDeContrato, type EdicionDeContrato } from './edicion-de-contrato';
import { cambioDeContrato, solicitudDeContrato } from './envio-de-contrato';
import { guardarConfirmandoLaUnidad } from './confirmacion-de-unidad';
import { usarReferenciasDeContrato, type ActualesDelContrato } from './usar-referencias-de-contrato';

const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor ? valor : null);

/** La localidad y la parcela que la dirección ya trae elegidas en la URL. */
function inicioDeLaConsulta() {
  const { query } = useRoute();
  return {
    localidadId: texto(query.localidad),
    parcelaIds: [texto(query.parcela)].filter(Boolean) as string[],
  };
}

const eleccion = (id: string | null, nombre: string | null) => (id && nombre ? { id, nombre } : null);

/** Lo que el contrato ya tiene elegido, para seguir ofreciéndolo aunque se haya inactivado. */
const actualesDe = (ficha: FichaDeContrato): ActualesDelContrato => ({
  contraparte: { id: ficha.contraparteId, nombre: ficha.contraparte },
  articulo: eleccion(ficha.articuloId, ficha.articuloNombre),
  unidad: eleccion(ficha.unidadDeEspecieId, ficha.unidadDeEspecieNombre),
});

/**
 * Trae el contrato que se edita o arma el nuevo; el nuevo puede venir con la localidad y las parcelas ya elegidas por la
 * dirección (al registrar un contrato desde la ficha de una parcela).
 */
function usarEdicionCargada(contratoId: string | null) {
  const inicio = inicioDeLaConsulta();
  const fallo = ref(false);
  const actuales = ref<ActualesDelContrato>({ contraparte: null, articulo: null, unidad: null });
  const cubiertas = ref<ParcelaDeContrato[]>([]);
  const { datos, cargando } = usarCarga<EdicionDeContrato>(
    async () => {
      if (!contratoId) return contratoNuevo(inicio);
      fallo.value = false;
      const ficha = await apiContratos.obtener(contratoId).catch((error: unknown) => {
        fallo.value = true;
        throw error;
      });
      actuales.value = actualesDe(ficha);
      cubiertas.value = ficha.parcelas;
      return edicionDeContrato(ficha);
    },
    contratoNuevo(inicio),
    'No se pudo cargar el contrato.',
  );
  return { edicion: datos, cargando, fallo, actuales, cubiertas };
}

/** Al cambiar la clase, la renta se acomoda: el comodato no lleva y el arrendamiento la exige. */
function acomodarLaRentaAlCambiarLaClase(edicion: Ref<EdicionDeContrato>): void {
  watch(
    () => edicion.value.clase,
    () => ajustarRentaALaClase(edicion.value),
  );
}

/** Guarda lo escrito: registra o cambia según haya id, y reparte los errores del servidor por campo. */
function usarGuardadoDeContrato(edicion: Ref<EdicionDeContrato>, contratoId: string | null) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  /** @returns El contrato guardado, o `null` si el servidor no lo aceptó. */
  async function guardar(): Promise<FichaDeContrato | null> {
    const id = contratoId;
    let guardado: FichaDeContrato | null = null;
    const aceptado = await enviar(async () => {
      guardado = id
        ? await guardarConfirmandoLaUnidad(
            (confirmar) => apiContratos.actualizar(id, { ...cambioDeContrato(edicion.value), ...confirmar }),
            avisos.confirmar,
          )
        : await apiContratos.registrar(solicitudDeContrato(edicion.value));
    });
    if (aceptado) avisos.exito(id ? 'Contrato actualizado.' : 'Contrato registrado.');
    return guardado;
  }

  return { enviando, errores, guardar };
}

/** Registrar un contrato o editarlo en página completa; sin id es nuevo. */
export function usarFormularioDeContrato(contratoId: string | null) {
  const { edicion, cargando, fallo, actuales, cubiertas } = usarEdicionCargada(contratoId);
  acomodarLaRentaAlCambiarLaClase(edicion);
  const guardado = usarGuardadoDeContrato(edicion, contratoId);
  const referencias = usarReferenciasDeContrato(edicion, actuales);

  return {
    ...guardado,
    edicion,
    cargando,
    /** Al editar, el contrato no se pudo traer: no hay nada que mostrar ni guardar. */
    fallo,
    cubiertas,
    referencias,
    esNuevo: computed(() => contratoId === null),
  };
}
