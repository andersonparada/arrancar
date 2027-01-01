import type { TiposDeFacturaEnLaFecha } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TIPOS_DTE_DE_UNA_VENTA } from '../../../dominio/tipos-dte-de-una-venta.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { ModuloDeFacturas, OrdenesDeFactura } from '../../puertos/puertos-de-facturas.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  facturas: OrdenesDeFactura;
  moduloDeFacturas: ModuloDeFacturas;
  consultas: Pick<ConsultasDeVentas, 'obtener'>;
}

export interface ConsultaDeTipos {
  fecha: string;
  /** La venta cuya factura se va a registrar; sin ella es una venta que todavía no existe. */
  ventaId?: string;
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

export class ObtenerTiposDeFacturaDeLaVenta extends CasoDeUsoConFuncion<ConsultaDeTipos, TiposDeFacturaEnLaFecha> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado sin el Libro de ventas; RecursoNoEncontrado si la venta no existe o no se ve. */
  protected async correr(operador: Operador, { fecha, ventaId }: ConsultaDeTipos): Promise<TiposDeFacturaEnLaFecha> {
    await this.dependencias.moduloDeFacturas.exigirActivo(operador);
    if (ventaId) await this.dependencias.consultas.obtener(ventaId);
    return paraLaVenta(await this.dependencias.facturas.tiposEnLaFecha(operador, fecha));
  }
}
