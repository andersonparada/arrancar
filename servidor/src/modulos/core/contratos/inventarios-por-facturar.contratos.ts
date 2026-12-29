/**
 * Eventos de «Me llegó» (`docs/modulos/planes-2026-12-28/ME-LLEGO.md` §9): mercadería de un proveedor que entra antes
 * de la factura. Contabilidad pone sus reglas en el paso B4. El dinero va en centavos de quetzal.
 */
import type { DatosComunes } from './inventarios.contratos.js';

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Entró mercadería sin factura: el costo estimado de cada renglón queda por facturar a ese proveedor. */
    'inventarios.entrada_por_facturar_registrada': DatosComunes & { proveedorId: string };
    /**
     * Se devolvió al proveedor mercadería que todavía no facturó. `costoCentavos` es lo que baja de lo por facturar;
     * `residuoCentavos`, la diferencia con lo que salió del inventario, que va a costo de ventas.
     */
    'inventarios.devolucion_por_facturar': DatosComunes & { proveedorId: string; entradaId: string };
  }
}

export {};
