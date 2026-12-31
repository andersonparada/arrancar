import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiOrdenes, type Orden } from '../../servicios/ordenes.api';
import { numeroDeOrden } from './detalles-de-orden';

export type AccionConMotivo = 'cerrar' | 'anular';

const HECHO: Record<AccionConMotivo, string> = { cerrar: 'cerrada', anular: 'anulada' };

function usarAccionesConMotivo(orden: { value: Orden | null }, id: string) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const pidiendo = ref<AccionConMotivo | null>(null);

  async function confirmarMotivo(motivo: string): Promise<void> {
    const accion = pidiendo.value;
    if (!accion) return;
    const listo = await enviar(async () => {
      orden.value = await apiOrdenes[accion](id, motivo);
    });
    if (!listo) return;
    pidiendo.value = null;
    avisos.exito(`Orden ${HECHO[accion]}.`);
  }

  return { pidiendo, confirmarMotivo, enviando, errores };
}

/** Enviar un borrador o eliminarlo, siempre preguntando antes. */
function usarAccionesDelBorrador(orden: { value: Orden | null }, id: string) {
  const avisos = usarAvisos();
  const router = useRouter();
  const { enviar } = usarFormulario();

  async function enviarOrden(): Promise<boolean> {
    const actual = orden.value;
    if (!actual) return false;
    const mensaje = `Se enviará la orden a ${actual.proveedorNombre}: ${actual.productos}.`;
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
    if (!(await enviar(() => apiOrdenes.eliminar(id)))) return;
    avisos.exito('Borrador eliminado.');
    await router.replace({ name: 'compras.ordenes' });
  }

  return { enviarOrden, eliminar };
}

export function usarFichaDeOrden(ordenId: string) {
  const { datos: orden, cargando } = usarCarga<Orden | null>(
    () => apiOrdenes.obtener(ordenId),
    null,
    'No se pudo abrir la orden.',
  );
  return {
    orden,
    cargando,
    ...usarAccionesDelBorrador(orden, ordenId),
    ...usarAccionesConMotivo(orden, ordenId),
  };
}
