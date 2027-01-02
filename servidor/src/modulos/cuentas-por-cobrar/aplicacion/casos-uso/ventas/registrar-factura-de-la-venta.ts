import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { ConceptoElegido } from '../../../dominio/conceptos-de-la-factura.js';
import { VentaNoSePuedeLigar } from '../../../dominio/liga-de-factura.js';
import type { ConceptosDeSuFactura } from '../../apoyo/ventas/con-factura/conceptos-de-su-factura.js';
import type { LigaDesdeLaVenta } from '../../apoyo/ventas/con-factura/liga-desde-la-venta.js';
import type { FacturaEscrita } from '../../dto/venta-con-factura.dto.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { ModuloDeFacturas } from '../../puertos/puertos-de-facturas.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';

/** Los datos de la factura ya hecha; el cliente, los renglones y el total salen de la venta. */
export type FacturaDeLaVentaSolicitada = Pick<
  FacturaEscrita,
  | 'tipoDte'
  | 'serie'
  | 'numero'
  | 'autorizacion'
  | 'fechaDeEmision'
  | 'tipoConfirmado'
  | 'fechaDelImpuesto'
  | 'motivoDelImpuesto'
> & {
  ventaId: string;
  /** Uno por producto que se vendió sin concepto de ingreso. */
  conceptos?: ConceptoElegido[] | undefined;
};

export interface DependenciasDeRegistrarSuFactura {
  guardia: GuardiaDeFunciones;
  permisosDeUsuario: PermisosDeUsuario;
  moduloDeFacturas: ModuloDeFacturas;
  consultas: ConsultasDeVentas;
  cajas: Pick<RepositorioDeCajas, 'buscar'>;
  liga: Pick<LigaDesdeLaVenta, 'ligar'>;
  conceptos: Pick<ConceptosDeSuFactura, 'lineasDe'>;
}

/**
 * «Registrar su factura», en la ficha de una venta entregada y sin factura (D1-i): anota en el Libro de ventas la
 * factura hecha fuera, ligada a la venta. No repite la mercadería ni el pago. Reenviar lo mismo responde lo mismo.
 */
export class RegistrarFacturaDeLaVenta extends CasoDeUsoConFuncion<
  FacturaDeLaVentaSolicitada,
  VentaDto,
  AsignacionesDelUsuario
> {
  readonly requisito = exento('Anota la factura de una venta ya hecha; no mueve caja ni crea cartera nueva');

  constructor(private readonly dependencias: DependenciasDeRegistrarSuFactura) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /** @throws AccesoDenegado, RecursoNoEncontrado, VentaNoSePuedeLigar, FaltaElConceptoDeIngreso y las del Libro. */
  protected async correr(
    operador: Operador,
    { ventaId, conceptos = [], ...factura }: FacturaDeLaVentaSolicitada,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<VentaDto> {
    if (!tienePermiso(asignaciones, 'cuentas-por-cobrar.ventas.ver')) throw new AccesoDenegado();
    const { moduloDeFacturas, consultas, liga } = this.dependencias;
    await moduloDeFacturas.exigirActivo(operador);
    const venta = await consultas.obtener(ventaId);
    if (venta.motivoDeControl === 'fel_externa') {
      throw new VentaNoSePuedeLigar(
        'Esta venta ya tiene una factura hecha fuera. Regístrela desde el Libro de ventas.',
      );
    }
    const porLigar = { ...factura, clienteId: venta.clienteId, total: venta.total, ventasAnotadas: [ventaId] };
    const localidadId = await this.localidadDe(venta.cajaId);
    const { avisos } = await liga.ligar(
      operador,
      { ...porLigar, localidadId },
      { lineas: () => this.dependencias.conceptos.lineasDe(ventaId, conceptos, `${factura.serie}-${factura.numero}`) },
    );
    return { ...(await consultas.obtener(ventaId)), avisos };
  }

  private async localidadDe(cajaId: string): Promise<string | null> {
    const caja = await this.dependencias.cajas.buscar(Identificador.desde<'Caja'>(cajaId));
    return caja?.instantanea().localidadId ?? null;
  }
}
