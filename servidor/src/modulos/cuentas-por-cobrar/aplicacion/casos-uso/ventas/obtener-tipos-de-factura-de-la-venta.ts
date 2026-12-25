import type { TiposDeFacturaEnLaFecha } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TIPOS_DTE_DE_UNA_VENTA } from '../../../dominio/tipos-dte-de-una-venta.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { ModuloDeFacturas, OrdenesDeFactura } from '../../puertos/puertos-de-facturas.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  facturas: OrdenesDeFactura;
  moduloDeFacturas: ModuloDeFacturas;
}

export const SOLO_DESDE_EL_LIBRO =
  'En meses anteriores al cambio, estas facturas se registran desde el Libro de ventas.';

const DE_UNA_VENTA: readonly string[] = TIPOS_DTE_DE_UNA_VENTA;

/** Lo que dice el libro, solo con los tipos que se pueden registrar desde una venta. */
function paraLaVenta(tipos: TiposDeFacturaEnLaFecha): TiposDeFacturaEnLaFecha {
  const ofrecidos = tipos.ofrecidos.filter((tipo) => DE_UNA_VENTA.includes(tipo));
  const avisos = Object.fromEntries(Object.entries(tipos.avisos).filter(([tipo]) => DE_UNA_VENTA.includes(tipo)));
  const sinNinguno = ofrecidos.length === 0 && tipos.ofrecidos.length > 0;
  return { ...tipos, ofrecidos, avisos, ...(sinNinguno && { motivoSinTipos: SOLO_DESDE_EL_LIBRO, avisos: {} }) };
}

export class ObtenerTiposDeFacturaDeLaVenta extends CasoDeUsoConFuncion<string, TiposDeFacturaEnLaFecha> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado sin el Libro de ventas. */
  protected async correr(operador: Operador, fecha: string): Promise<TiposDeFacturaEnLaFecha> {
    await this.dependencias.moduloDeFacturas.exigirActivo(operador);
    return paraLaVenta(await this.dependencias.facturas.tiposEnLaFecha(operador, fecha));
  }
}
