import { computed, onMounted, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiConceptosDeIngreso, type ConceptoDeIngreso } from '../../servicios/conceptos-de-ingreso.api';
import { apiDocumentos, type ClienteParaVentas } from '../../servicios/documentos.api';
import {
  opcionesDeClase,
  opcionesDeClientes,
  opcionesDeConceptos,
  opcionesDeDestinos,
  opcionesDeTipoDeLinea,
} from './opciones-de-completar';

/** Lee los clientes y los conceptos al abrir; lo que no se puede leer queda vacío. */
function usarListas() {
  const clientes = ref<ClienteParaVentas[]>([]);
  const conceptos = ref<ConceptoDeIngreso[]>([]);
  onMounted(async () => {
    const [deClientes, deConceptos] = await Promise.allSettled([
      apiDocumentos.listarClientes(),
      apiConceptosDeIngreso.listar(),
    ]);
    if (deClientes.status === 'fulfilled') clientes.value = deClientes.value;
    if (deConceptos.status === 'fulfilled') conceptos.value = deConceptos.value;
  });
  return { clientes, conceptos };
}

/**
 * Los clientes y los conceptos de ingreso que ofrece «Completar» y con los que se muestran los nombres. Si no se pueden
 * leer (por falta de permiso, por ejemplo) las listas quedan vacías: la bandeja se ve igual y las propuestas del
 * servidor siguen valiendo.
 */
export function usarCatalogosDeLaBandeja() {
  const { clientes, conceptos } = usarListas();
  return {
    /** Todos, activos o no: una propuesta puede apuntar a uno que ya no se ofrece. */
    nombres: computed(() => ({
      conceptos: new Map(conceptos.value.map(({ id, nombre }) => [id, nombre])),
      clientes: new Map(clientes.value.map(({ id, nombre }) => [id, nombre])),
      tiposDeConcepto: new Map(conceptos.value.map(({ id, tipo }) => [id, tipo])),
    })),
    opciones: computed(() => ({
      clientes: opcionesDeClientes(clientes.value),
      conceptos: opcionesDeConceptos(conceptos.value),
      clases: opcionesDeClase(),
      tiposDeLinea: opcionesDeTipoDeLinea(),
      destinos: opcionesDeDestinos(),
    })),
    conCartera: computed(() => usarSesion().moduloActivo('cuentas-por-cobrar')),
  };
}
