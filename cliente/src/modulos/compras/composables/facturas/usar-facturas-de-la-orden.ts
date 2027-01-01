import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiFacturas, type FacturasDeLaOrden } from '../../servicios/facturas.api';

export type PedidoSobreFacturas =
  | { accion: 'desligar'; ligaId: string }
  | { accion: 'aceptar'; documentoId: string }
  /** La clave se toma al abrir la ventana: con mala señal el reintento no liga dos veces. */
  | { accion: 'bodega'; ligaId: string; clave: string };

const NADA: FacturasDeLaOrden = { facturas: [], cotejo: null };

const HECHO = {
  desligar: 'Se desligó de la orden.',
  aceptar: 'Diferencias aceptadas.',
  bodega: 'Se ligó en bodega.',
} as const;

async function hacer(ordenId: string, pedido: PedidoSobreFacturas, motivo: string): Promise<unknown> {
  if (pedido.accion === 'desligar') return apiFacturas.desligar(pedido.ligaId, motivo);
  if (pedido.accion === 'aceptar') return apiFacturas.aceptar(pedido.documentoId, { ordenId, motivo });
  const datos = { claveDeIdempotencia: pedido.clave, motivoDeLaDiferencia: motivo.trim() || null };
  return apiFacturas.ligarEnBodega(pedido.ligaId, datos);
}

/** Lo facturado de una orden, su cotejo, desligar, aceptar diferencias y ligar en bodega lo que llegó después. */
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

  async function confirmar(motivo: string): Promise<void> {
    const pedido = pidiendo.value;
    if (!pedido || !(await enviar(() => hacer(ordenId, pedido, motivo)))) return;
    pidiendo.value = null;
    avisos.exito(HECHO[pedido.accion]);
    await cargar();
    alCambiar();
  }

  return { datos, pidiendo, confirmar, enviando, errores };
}
