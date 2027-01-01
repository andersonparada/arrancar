import { ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiOrdenes, type OpcionesDeOrden, type Orden, type PedidoAnterior } from '../../servicios/ordenes.api';
import { copiaDeOrden, formularioDeOrden, ordenNueva, type FormularioDeOrden } from './edicion-de-orden';
import { fechaDeHoy } from './fechas';
import { usarGuardadoDeOrden } from './usar-guardado-de-orden';

export interface OrigenDelFormulario {
  /** La orden que se corrige; sin ella es una nueva. */
  ordenId?: string;
  /** La orden de la que se copia («Pedir otra vez»). */
  copiarDe?: string;
}

const SIN_OPCIONES: OpcionesDeOrden = {
  ...{ proveedores: [], conceptos: [], productos: [], localidades: [], departamentos: [] },
  ...{ monedas: [], combustibles: [], conBodega: false, localidadObligatoria: false },
};

function usarOrdenInicial({ ordenId, copiarDe }: OrigenDelFormulario) {
  const edicion = ref<FormularioDeOrden>(ordenNueva(fechaDeHoy()));
  const original = ref<Orden | null>(null);
  const traer = async () => {
    const opciones = await apiOrdenes.opciones();
    const id = ordenId ?? copiarDe;
    if (!id) return opciones;
    const orden = await apiOrdenes.obtener(id);
    if (ordenId) original.value = orden;
    edicion.value = ordenId ? formularioDeOrden(orden) : copiaDeOrden(orden, fechaDeHoy());
    return opciones;
  };
  const carga = usarCarga(traer, SIN_OPCIONES, 'No se pudo abrir el formulario.');
  return { edicion, original, opciones: carga.datos, cargando: carga.cargando, fallo: carga.fallo };
}

/** Lo que ya se le ha pedido al proveedor elegido, para repetirlo de un toque. */
function usarPedidosAnteriores(edicion: { value: FormularioDeOrden }) {
  const anteriores = ref<PedidoAnterior[]>([]);
  watch(
    () => edicion.value.proveedorId,
    async (proveedorId) => {
      anteriores.value = [];
      // Es solo una ayuda: si falla, el formulario sigue sirviendo.
      const pedidos = proveedorId ? await apiOrdenes.anteriores(proveedorId).catch(() => []) : [];
      if (edicion.value.proveedorId === proveedorId) anteriores.value = pedidos;
    },
  );
  return anteriores;
}

export function usarFormularioDeOrden(origen: OrigenDelFormulario) {
  const base = usarOrdenInicial(origen);
  const puede = usarSesion().puede;
  return {
    ...base,
    ...usarGuardadoDeOrden(base),
    anteriores: usarPedidosAnteriores(base.edicion),
    puedeEnviar: puede('compras.ordenes.enviar'),
  };
}
