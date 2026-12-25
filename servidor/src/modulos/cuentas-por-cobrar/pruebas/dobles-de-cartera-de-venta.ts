import { randomUUID } from 'node:crypto';
import type { DependenciasDeCarteraDeVenta } from '../aplicacion/apoyo/ventas/dependencias-de-cartera-de-venta.js';
import type { CargoDeVenta, CobroDeVenta, VentasEnCartera } from '../aplicacion/puertos/puertos-de-venta-en-cartera.js';

/** La cartera de las ventas en memoria: guarda cargos y lo que se le pida responder. */
export class VentasEnCarteraEnMemoria implements VentasEnCartera {
  cargos: (CargoDeVenta & { id: string })[] = [];
  recibos: CobroDeVenta[] = [];
  ajenos: string[] = [];
  anulados: string[] = [];

  async bloquearCredito(): Promise<void> {}

  async agregarCargo(cargo: CargoDeVenta): Promise<string> {
    const id = randomUUID();
    this.cargos.push({ ...cargo, id });
    return id;
  }

  async anularCargo(cargoId: string): Promise<void> {
    this.anulados.push(cargoId);
  }

  async cobrosDeLaVenta(): Promise<CobroDeVenta[]> {
    return this.recibos;
  }

  async bloquearCobros(): Promise<CobroDeVenta[]> {
    return this.recibos;
  }

  async movimientosAjenos(): Promise<string[]> {
    return this.ajenos;
  }
}

/** Solo lo que usan las pruebas de contado y de anulación; el resto de la cartera se prueba contra PostgreSQL. */
export function carteraDeVentaEnMemoria(ventas = new VentasEnCarteraEnMemoria()): DependenciasDeCarteraDeVenta {
  return {
    ventas,
    deshacer: {
      cuentasDeBancos: { cuentaDe: async () => null },
      anulaciones: { aplicacionesVigentes: async () => [], retencionesVigentes: async () => [] },
      documentos: { buscarPorId: async () => null },
      devoluciones: { tieneVigentesDelCobro: async () => false },
      saldos: { bloquear: async () => null },
    },
    condiciones: { de: async () => ({ diasDeCredito: 30, limiteCentavos: null }) },
    saldos: { saldoCentavos: async () => 0 },
    plazo: { meses: async () => 1 },
    entorno: { bancosActivo: async () => false },
  } as unknown as DependenciasDeCarteraDeVenta;
}
