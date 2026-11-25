import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { OpcionDeCatalogo } from '../../servicios/catalogos.api';
import { apiContratos, type FichaDeContrato, type ParcelaDeContrato } from '../../servicios/contratos.api';
import { ajustarRentaALaClase, contratoNuevo, edicionDeContrato, type EdicionDeContrato } from './edicion-de-contrato';
import { cambioDeContrato, solicitudDeContrato } from './envio-de-contrato';
import { usarReferenciasDeContrato } from './usar-referencias-de-contrato';

const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor ? valor : null);

/**
 * Trae el contrato que se edita o arma el nuevo; el nuevo puede venir con la localidad y las parcelas ya elegidas por la
 * dirección (al registrar un contrato desde la ficha de una parcela).
 */
function usarEdicionCargada(contratoId: string | null) {
  const { query } = useRoute();
  const inicio = {
    localidadId: texto(query.localidad),
    parcelaIds: [texto(query.parcela)].filter(Boolean) as string[],
  };
  const contraparteActual = ref<OpcionDeCatalogo | null>(null);
  const cubiertas = ref<ParcelaDeContrato[]>([]);
  const { datos, cargando } = usarCarga<EdicionDeContrato>(
    async () => {
      if (!contratoId) return contratoNuevo(inicio);
      const ficha = await apiContratos.obtener(contratoId);
      contraparteActual.value = { id: ficha.contraparteId, nombre: ficha.contraparte };
      cubiertas.value = ficha.parcelas;
      return edicionDeContrato(ficha);
    },
    contratoNuevo(inicio),
    'No se pudo cargar el contrato.',
  );
  return { edicion: datos, cargando, contraparteActual, cubiertas };
}

/** Al cambiar la clase, la renta se acomoda: el comodato no lleva y el arrendamiento la exige. */
function acomodarLaRentaAlCambiarLaClase(edicion: Ref<EdicionDeContrato>): void {
  watch(
    () => edicion.value.clase,
    () => ajustarRentaALaClase(edicion.value),
  );
}

/** Guarda lo escrito: registra o cambia según haya id, y reparte los errores del servidor por campo. */
function usarGuardadoDeContrato(edicion: Ref<EdicionDeContrato>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  /** @returns El contrato guardado, o `null` si el servidor no lo aceptó. */
  async function guardar(): Promise<FichaDeContrato | null> {
    const { id } = edicion.value;
    let guardado: FichaDeContrato | null = null;
    const aceptado = await enviar(async () => {
      guardado = id
        ? await apiContratos.actualizar(id, cambioDeContrato(edicion.value))
        : await apiContratos.registrar(solicitudDeContrato(edicion.value));
    });
    if (aceptado) avisos.exito(id ? 'Contrato actualizado.' : 'Contrato registrado.');
    return guardado;
  }

  return { enviando, errores, guardar };
}

/** Registrar un contrato o editarlo en página completa; sin id es nuevo. */
export function usarFormularioDeContrato(contratoId: string | null) {
  const { edicion, cargando, contraparteActual, cubiertas } = usarEdicionCargada(contratoId);
  acomodarLaRentaAlCambiarLaClase(edicion);
  const guardado = usarGuardadoDeContrato(edicion);
  const referencias = usarReferenciasDeContrato(edicion, contraparteActual);

  return {
    ...guardado,
    edicion,
    cargando,
    cubiertas,
    referencias,
    esNuevo: computed(() => contratoId === null),
  };
}
