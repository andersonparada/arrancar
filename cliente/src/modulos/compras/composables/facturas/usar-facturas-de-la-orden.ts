import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiFacturas, type FacturasDeLaOrden } from '../../servicios/facturas.api';

export type PedidoSobreFacturas = { accion: 'desligar'; ligaId: string } | { accion: 'aceptar'; documentoId: string };

const NADA: FacturasDeLaOrden = { facturas: [], cotejo: null };

const HECHO = { desligar: 'Se desligó de la orden.', aceptar: 'Diferencias aceptadas.' } as const;

/** Lo facturado de una orden, su cotejo, desligar y aceptar diferencias. */
export function usarFacturasDeLaOrden(ordenId: string, alCambiar: () => void) {
  const puedeVer = usarSesion().puede('compras.facturas.ver');
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const pidiendo = ref<PedidoSobreFacturas | null>(null);
  const { datos, cargar } = usarCarga<FacturasDeLaOrden>(
    async () => (puedeVer ? await apiFacturas.deLaOrden(ordenId) : NADA),
    NADA,
    'No se pudo abrir lo facturado.',
  );

  const hacer = (pedido: PedidoSobreFacturas, motivo: string) =>
    pedido.accion === 'desligar'
      ? apiFacturas.desligar(pedido.ligaId, motivo)
      : apiFacturas.aceptar(pedido.documentoId, { ordenId, motivo });

  async function confirmar(motivo: string): Promise<void> {
    const pedido = pidiendo.value;
    if (!pedido || !(await enviar(() => hacer(pedido, motivo)))) return;
    pidiendo.value = null;
    avisos.exito(HECHO[pedido.accion]);
    await cargar();
    alCambiar();
  }

  return { datos, pidiendo, confirmar, enviando, errores };
}
