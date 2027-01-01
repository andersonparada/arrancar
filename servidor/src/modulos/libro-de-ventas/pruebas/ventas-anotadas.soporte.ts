import type {
  BusquedaDeVentasPorLigar,
  LigaPreparada,
  PeticionDeLiga,
  VentaLigada,
  VentasPorLigar,
} from '../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import type { VentasAnotadas } from '../aplicacion/puertos/puertos-de-ligas.js';

/** Las ventas sin factura de Cuentas por cobrar, dadas a mano por cada prueba. */
export class VentasAnotadasEnMemoria implements VentasAnotadas {
  encendido = true;
  halladas: VentasPorLigar = { ventas: [], enOtraCaja: 0, delCliente: 0, delDia: null };
  preparada: LigaPreparada = { ventas: [], cargoIds: [], serviciosSinCobrar: false };
  readonly guardadas: Array<{ documentoId: string; ventaIds: string[]; fecha: string }> = [];
  readonly busquedas: BusquedaDeVentasPorLigar[] = [];

  async activo(): Promise<boolean> {
    return this.encendido;
  }

  async buscar(_operador: unknown, busqueda: BusquedaDeVentasPorLigar): Promise<VentasPorLigar> {
    this.busquedas.push(busqueda);
    return this.halladas;
  }

  async preparar(_operador: unknown, _peticion: PeticionDeLiga): Promise<LigaPreparada> {
    return this.preparada;
  }

  async guardar(_operador: unknown, datos: { documentoId: string; ventaIds: string[]; fecha: string }): Promise<void> {
    this.guardadas.push(datos);
  }
}

/** Una venta de bienes de contado, lista para ligar. */
export const ventaLigada = (datos: Partial<VentaLigada> = {}): VentaLigada => ({
  ventaId: '00000000-0000-4000-8000-0000000000a1',
  numero: 'V-1',
  fecha: '2026-03-10',
  totalCentavos: 11200,
  inscrita: true,
  regimenIva: 'general',
  condicion: 'contado',
  lineas: [
    {
      conceptoDeIngresoId: 'concepto',
      tipo: 'bien',
      claseFiscal: 'gravada',
      totalCentavos: 11200,
    } as VentaLigada['lineas'][number],
  ],
  pagos: [],
  ...datos,
});
