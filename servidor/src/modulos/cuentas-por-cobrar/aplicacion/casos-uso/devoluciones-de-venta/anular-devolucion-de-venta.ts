import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  anulacionDeLaFactura,
  motivoDeAnulacionDeVenta,
  type AnulacionDeFactura,
} from '../../../dominio/anulacion-de-venta-con-factura.js';
import { NotaDelCertificadorNoSeAnula } from '../../../dominio/camino-de-devolucion.js';
import { exigirQueLaFacturaDelDiaCubra } from '../../../dominio/factura-del-dia.js';
import { DevolucionDeVentaYaAnulada } from '../../../dominio/errores-de-devolucion-de-venta.js';
import { DevolucionDeVentaAnulada } from '../../../dominio/eventos-de-devolucion-de-venta.js';
import { autorizarAnulacion } from '../../apoyo/autorizaciones/autorizar-anulacion.js';
import type { DependenciasDeAnularDevolucion } from '../../apoyo/devoluciones-de-venta/dependencias-de-anulacion.js';
import { RECURSO_DE_DEVOLUCIONES_DE_VENTA } from '../../apoyo/devoluciones-de-venta/dependencias.js';
import { revertirElDinero } from '../../apoyo/devoluciones-de-venta/reversion-del-dinero.js';
import { deshacerElDocumento } from '../../apoyo/devoluciones-de-venta/reversion-del-documento.js';
import type { DevolucionDeVentaDto, SolicitudDeAnulacionDeDevolucion } from '../../dto/devolucion-de-venta.dto.js';
import type { DevolucionPorAnular, LoMovidoPorLaDevolucion } from '../../puertos/puertos-de-anulacion-de-devolucion.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

interface Autorizada {
  operador: Operador;
  devolucion: DevolucionPorAnular;
  venta: VentaPorDevolver;
  movido: LoMovidoPorLaDevolucion;
  anterior: DevolucionDeVentaDto;
  factura: AnulacionDeFactura | null;
  motivo: string;
  hoy: string;
  autorizacionId: string | null;
}

export class AnularDevolucionDeVenta extends CasoDeUsoConFuncion<
  SolicitudDeAnulacionDeDevolucion,
  DevolucionDeVentaDto
> {
  readonly requisito = bajandoElDinero(
    segunLaOperacion('Anular una devolución no exige una función; con dinero en la cartera toma su candado'),
  );

  constructor(private readonly dependencias: DependenciasDeAnularDevolucion) {
    super(dependencias.guardia);
  }

  /**
   * Deshace una devolución con la autorización de una segunda persona: primero el dinero, luego la nota o la rebaja y
   * al final el kardex. Nunca se borra.
   * @throws RecursoNoEncontrado, DevolucionDeVentaYaAnulada, VentaInvalida, TurnoNoAbierto, SaldoDeLaDevolucionUsado,
   * MesCerrado, RequiereInventarios y las de la segunda persona.
   */
  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeAnulacionDeDevolucion,
  ): Promise<DevolucionDeVentaDto> {
    const autorizada = await this.autorizar(operador, solicitud);
    const avisos = await this.deshacer(autorizada);
    await this.auditarYPublicar(autorizada);
    const { devolucionesDeVenta } = this.dependencias;
    return { ...(await devolucionesDeVenta.buscar(solicitud.devolucionId))!, avisos };
  }

  private async autorizar(operador: Operador, solicitud: SolicitudDeAnulacionDeDevolucion): Promise<Autorizada> {
    const { anulaciones, devolucionesDeVenta, reloj } = this.dependencias;
    const anterior = await devolucionesDeVenta.buscar(solicitud.devolucionId);
    if (!anterior) throw new RecursoNoEncontrado('La devolución');
    if (anterior.notaDelCertificador) throw new NotaDelCertificadorNoSeAnula();
    // La venta antes que la devolución, en el orden en que se registran.
    const venta = (await devolucionesDeVenta.bloquearVenta(anterior.ventaId))!;
    const devolucion = (await anulaciones.bloquear(anterior.id))!;
    if (devolucion.estado === 'anulada') throw new DevolucionDeVentaYaAnulada();
    await this.exigirQueLaFacturaLoCubra(venta.id, anterior);
    const motivo = motivoDeAnulacionDeVenta(solicitud);
    const hoy = await reloj.hoy(operador);
    const comoVenta = {
      // Sin nota se deshace como una venta sin factura: solo la rebaja de la cartera.
      clase: anterior.porRegularizar ? ('control' as const) : venta.clase,
      estado: 'vigente' as const,
      estadoFiscal: 'transcrito',
      fecha: venta.fecha,
    };
    const factura = anulacionDeLaFactura(comoVenta, solicitud, hoy);
    const autorizacionId = await this.segundaPersona(operador, devolucion, solicitud);
    const movido = await anulaciones.loMovido(devolucion.id);
    return { operador, devolucion, venta, movido, anterior, factura, motivo, hoy, autorizacionId };
  }

  private async exigirQueLaFacturaLoCubra(ventaId: string, { total }: DevolucionDeVentaDto): Promise<void> {
    const { ventas, devolucionesDeVenta } = this.dependencias;
    const ligadoCentavos = await ventas.montoEnFacturaDelDia(ventaId);
    if (ligadoCentavos === null) return;
    const vendidas = await devolucionesDeVenta.lineasVendidas(ventaId);
    const neto = vendidas.reduce((suma, linea) => suma + linea.totalCentavos - linea.devueltaCentavos, 0);
    const factura = await ventas.facturaQueLaCubre(ventaId);
    exigirQueLaFacturaDelDiaCubra({ factura, ligadoCentavos }, neto + aCentavos(total));
  }

  /** Siempre la pide: quién anula no es quien dice que está bien. */
  private async segundaPersona(
    operador: Operador,
    { id, cajaId, claseDeCaja, totalCentavos }: DevolucionPorAnular,
    { autorizacionId, causa }: SolicitudDeAnulacionDeDevolucion,
  ): Promise<string | null> {
    await autorizarAnulacion(this.dependencias, {
      ...{ operador, accion: 'anular_devolucion_de_venta', referencia: id, montoEnCentavos: totalCentavos },
      ...{
        caja: { id: cajaId, clase: claseDeCaja },
        autorizacionId: autorizacionId ?? null,
        causa: causa ?? null,
        permisoDelPasado: null,
      },
    });
    return autorizacionId ?? null;
  }

  private async deshacer(autorizada: Autorizada): Promise<string[]> {
    const { operador, devolucion, movido, motivo, hoy, factura, autorizacionId } = autorizada;
    const abonoId = movido.abonoId ?? (await this.abonoDeLaNota(devolucion));
    await revertirElDinero(this.dependencias, { operador, devolucion, movido, motivo, hoy }, abonoId);
    await this.dependencias.anulaciones.anular(devolucion.id, {
      ...{ anuladoPor: operador.usuarioId, motivo, fecha: hoy, autorizacionId },
    });
    const avisos = await deshacerElDocumento(this.dependencias, {
      ...{ operador, devolucion, motivo, factura, abonoId },
    });
    await this.deshacerElKardex(autorizada);
    return avisos;
  }

  private async abonoDeLaNota({ certificacionId }: DevolucionPorAnular): Promise<string | null> {
    if (!certificacionId) return null;
    const { certificaciones, documentos } = this.dependencias;
    const nota = (await certificaciones.buscar(certificacionId))!;
    return (await documentos.buscarPorDocumentoDeLibro(nota.documentoDeLibroId!, true))?.id ?? null;
  }

  private async deshacerElKardex({ operador, movido, motivo }: Autorizada): Promise<void> {
    // Primero el ajuste de lo perdido: sin él no habría existencia que volver a quitar.
    if (movido.perdidas.length) {
      await this.dependencias.perdidas.anular(operador, { origenes: movido.perdidas, motivo });
    }
    for (const origenId of movido.filasEnElKardex) {
      await this.dependencias.ordenes.anularDevolucion(operador, { origenId, motivo });
    }
  }

  private async auditarYPublicar(autorizada: Autorizada): Promise<void> {
    const { auditoria, publicadorDeEventos } = this.dependencias;
    const { devolucion, anterior, motivo } = autorizada;
    await auditoria.registrar({
      recurso: RECURSO_DE_DEVOLUCIONES_DE_VENTA,
      registroId: devolucion.id,
      accion: 'anular',
      anterior,
      motivo,
    });
    await publicadorDeEventos.publicar([await this.evento(autorizada)]);
  }

  private async evento({ operador, devolucion, venta, movido, anterior, hoy }: Autorizada) {
    const vendidas = await this.dependencias.devolucionesDeVenta.lineasVendidas(venta.id);
    const lineas = anterior.lineas.flatMap(({ lineaDeVentaId, monto }) => {
      const { conceptoDeIngresoId, tipo, claseFiscal } = vendidas.find((linea) => linea.lineaId === lineaDeVentaId)!;
      const totalCentavos = aCentavos(monto);
      return totalCentavos ? [{ conceptoDeIngresoId, tipo, claseFiscal, totalCentavos }] : [];
    });
    const sinCartera = devolucion.entregadoCentavos > 0 && !movido.saldo;
    return new DevolucionDeVentaAnulada({
      ...{ empresaId: operador.empresaId, devolucionId: devolucion.id, ventaId: venta.id, clase: venta.clase },
      ...{ fecha: devolucion.fecha, fechaDeAnulacion: hoy, clienteId: venta.clienteId, inscrita: venta.inscrita },
      ...{ regimenIva: venta.regimenIva, condicion: venta.condicion, totalCentavos: devolucion.totalCentavos, lineas },
      directo: sinCartera ? { montoCentavos: devolucion.entregadoCentavos, destinoDelDinero: 'caja' } : null,
    });
  }
}
