import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiOrdenes, type LineaDeOrden, type Orden } from '../../servicios/ordenes.api';
import { numeroDeOrden } from './detalles-de-orden';
import { usarAvisoDePresupuesto } from './usar-aviso-de-presupuesto';

export type AccionConMotivo = 'cerrar' | 'anular';

/** Lo que se está por dejar sin efecto: la orden entera o lo que falta de una cosa. */
export type PeticionDeMotivo = { accion: AccionConMotivo } | { accion: 'cerrarLinea'; linea: LineaDeOrden };

const HECHO: Record<PeticionDeMotivo['accion'], string> = {
  cerrar: 'Orden cerrada.',
  anular: 'Orden anulada.',
  cerrarLinea: 'Ya no se espera el resto.',
};

function dejarSinEfecto(orden: Orden, pedido: PeticionDeMotivo, motivo: string): Promise<Orden> {
  const datos = { motivo, revision: orden.revision };
  if (pedido.accion === 'cerrarLinea') return apiOrdenes.cerrarLinea(orden.id, pedido.linea.id, datos);
  return apiOrdenes[pedido.accion](orden.id, datos);
}

function usarAccionesConMotivo(orden: { value: Orden | null }) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const pidiendo = ref<PeticionDeMotivo | null>(null);

  async function confirmarMotivo(motivo: string): Promise<void> {
    const pedido = pidiendo.value;
    const actual = orden.value;
    if (!pedido || !actual) return;
    const listo = await enviar(async () => {
      orden.value = await dejarSinEfecto(actual, pedido, motivo);
    });
    if (!listo) return;
    pidiendo.value = null;
    avisos.exito(HECHO[pedido.accion]);
  }

  return { pidiendo, confirmarMotivo, enviando, errores };
}

/** Lo que se va a enviar y, antes de confirmar, lo que Presupuestos tiene que decir. */
const mensajeDeEnvio = (orden: Orden, avisos: string[]): string =>
  [`Se enviará la orden a ${orden.proveedorNombre}: ${orden.productos}.`, ...avisos].join(' ');

/** Enviar un borrador o eliminarlo, siempre preguntando antes. */
function usarAccionesDelBorrador(orden: { value: Orden | null }, id: string, presupuesto: { value: string[] }) {
  const avisos = usarAvisos();
  const router = useRouter();
  const { enviar } = usarFormulario();

  async function enviarOrden(): Promise<boolean> {
    const actual = orden.value;
    if (!actual) return false;
    const mensaje = mensajeDeEnvio(actual, presupuesto.value);
    if (!(await avisos.confirmar({ titulo: 'Enviar la orden', mensaje, textoConfirmar: 'Enviar' }))) return false;
    return enviar(async () => {
      orden.value = await apiOrdenes.enviar(id, actual.revision);
      avisos.exito(`${numeroDeOrden(orden.value)} lista. Ahora mándesela al proveedor.`);
    });
  }

  async function eliminar(): Promise<void> {
    const mensaje = 'El borrador se borra y no se puede recuperar.';
    const opciones = { titulo: 'Eliminar el borrador', mensaje, textoConfirmar: 'Eliminar', peligroso: true };
    if (!(await avisos.confirmar(opciones))) return;
    const revision = orden.value?.revision;
    if (revision === undefined || !(await enviar(() => apiOrdenes.eliminar(id, revision)))) return;
    avisos.exito('Borrador eliminado.');
    await router.replace({ name: 'compras.ordenes' });
  }

  return { enviarOrden, eliminar };
}

export function usarFichaDeOrden(ordenId: string) {
  const {
    datos: orden,
    cargando,
    cargar,
  } = usarCarga<Orden | null>(() => apiOrdenes.obtener(ordenId), null, 'No se pudo abrir la orden.');
  const { avisosDePresupuesto } = usarAvisoDePresupuesto(orden);
  return {
    orden,
    cargando,
    cargar,
    avisosDePresupuesto,
    ...usarAccionesDelBorrador(orden, ordenId, avisosDePresupuesto),
    ...usarAccionesConMotivo(orden),
  };
}
