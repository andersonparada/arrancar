import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CobroNuevo } from '../../../dominio/cobros/cobro.js';
import { fotoDeSaldos, type ParteDelPago } from '../../../dominio/cobros/clases-de-recibo.js';
import { CobroRegistrado, destinoDelDinero } from '../../../dominio/cobros/eventos-de-cobros.js';
import { saldoAFavorDelCobro } from '../../../dominio/cobros/lineas-del-cobro.js';
import { MovimientoDeCaja } from '../../../dominio/movimiento-de-caja.js';
import type { PeticionDePagoEnCaja } from '../../dto/pago-en-caja.dto.js';
import type { NumeroDeRecibo } from '../../puertos/puertos-de-cobros.js';
import { ClaveYaGuardada } from '../../errores-de-ventas.js';
import { CORRELATIVO_DE_MOVIMIENTOS } from '../movimientos/dependencias-de-movimientos.js';
import type { DependenciasDePagoEnCaja } from './dependencias-de-pagos-en-caja.js';
import { huellaDelPago } from './huella-del-pago.js';
import type { PagoRevisado } from './revisor-del-pago.js';

/** El movimiento de un pago de un cliente no lleva concepto, comprobante, autorización ni tope. */
const SIN_LO_QUE_NO_LLEVA_UN_PAGO = {
  tipo: 'abono_de_cartera',
  autorizacionId: null,
  conceptoId: null,
  tipoDelConcepto: null,
  fotoArchivoId: null,
  movimientoRelacionadoId: null,
  topeDeGastoEnCentavos: 0,
} as const;

/** Un recibo por guardar: su parte del pago, su número ya tomado y si es el que lleva la clave de idempotencia. */
interface ReciboPorGrabar {
  parte: ParteDelPago;
  numero: NumeroDeRecibo;
  grupoDePagoId: string | null;
  claveDeIdempotencia: string | null;
  hashDelContenido: string | null;
}

export interface PagoPorGrabar {
  pedido: PeticionDePagoEnCaja;
  revisado: PagoRevisado;
}

/**
 * Guarda un pago en caja (§6.3 y §24.8-L): por cada recibo, su movimiento de caja `abono_de_cartera`, su cobro y sus
 * aplicaciones; dos recibos se unen con el grupo de pago. Los números se toman todos antes, el de cobro primero.
 */
export class GrabadorDelPago {
  constructor(private readonly dependencias: DependenciasDePagoEnCaja) {}

  async grabar(operador: Operador, { pedido, revisado }: PagoPorGrabar): Promise<string[]> {
    const recibos = await this.numerar(operador, pedido, revisado);
    const cobroIds: string[] = [];
    const eventos: CobroRegistrado[] = [];
    for (const recibo of recibos) {
      const cobro = await this.grabarRecibo(operador, { pedido, revisado }, recibo);
      cobroIds.push(cobro.id);
      eventos.push(this.evento(operador, cobro, recibo.parte));
    }
    // Con todos los recibos aplicados: uno puede pagar el interés que el otro reservaría.
    for (const cobroId of cobroIds) await this.dependencias.cobros.fijarReserva(cobroId);
    await this.dependencias.publicadorEventos.publicar(eventos);
    return cobroIds;
  }

  private async numerar(
    operador: Operador,
    pedido: PeticionDePagoEnCaja,
    { partes, fecha, turno }: PagoRevisado,
  ): Promise<ReciboPorGrabar[]> {
    const grupoDePagoId = partes.length > 1 ? crypto.randomUUID() : null;
    const recibos: ReciboPorGrabar[] = [];
    for (const [indice, parte] of partes.entries()) {
      const { cajaId } = turno.instantanea();
      const numero = await this.dependencias.numerador.siguiente(operador, { fecha, clase: parte.clase, cajaId });
      const llevaLaClave = indice === 0;
      recibos.push({
        parte,
        numero,
        grupoDePagoId,
        claveDeIdempotencia: llevaLaClave ? pedido.claveDeIdempotencia : null,
        hashDelContenido: llevaLaClave ? huellaDelPago(pedido) : null,
      });
    }
    return recibos;
  }

  private async grabarRecibo(operador: Operador, pago: PagoPorGrabar, recibo: ReciboPorGrabar): Promise<CobroNuevo> {
    const movimiento = await this.movimiento(pago, recibo);
    const cobro = await this.cobro(pago, recibo, movimiento);
    const { cobros, movimientos } = this.dependencias;
    if (!(await movimientos.agregarSiLaClaveEsNueva(movimiento))) throw new ClaveYaGuardada();
    await cobros.agregar(cobro);
    await cobros.agregarAplicaciones(
      cobro,
      recibo.parte.lineas.map((linea) => ({ ...linea, fecha: cobro.fecha })),
    );
    await this.avisarALibroDeVentas(operador, pago.revisado, recibo.parte);
    return cobro;
  }

  private async movimiento(
    { pedido, revisado }: PagoPorGrabar,
    { parte, claveDeIdempotencia, hashDelContenido }: ReciboPorGrabar,
  ): Promise<MovimientoDeCaja> {
    const { correlativos, catalogo } = this.dependencias;
    const { empresaId, id, cajaId } = revisado.turno.instantanea();
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_MOVIMIENTOS, revisado.fecha);
    const medio = await catalogo.medio(pedido.medioId);
    return MovimientoDeCaja.registrar({
      ...SIN_LO_QUE_NO_LLEVA_UN_PAGO,
      empresaId,
      turnoId: id.valor,
      cajaId,
      numero,
      anioDeNumero: anio,
      medioId: pedido.medioId,
      claseDelMedio: medio!.clase,
      montoEnCentavos: parte.montoCentavos,
      descripcion: `Pago de ${revisado.clienteNombre}`.slice(0, 200),
      referencia: revisado.medio.referencia,
      claveDeIdempotencia,
      hashDelContenido,
    });
  }

  private async cobro(
    { pedido, revisado }: PagoPorGrabar,
    { parte, numero, grupoDePagoId }: ReciboPorGrabar,
    movimiento: MovimientoDeCaja,
  ): Promise<CobroNuevo> {
    const anterior = await this.dependencias.deudas.de(pedido.clienteId, parte.clase);
    return {
      ...revisado.medio,
      ...fotoDeSaldos(anterior, parte.lineas),
      id: crypto.randomUUID(),
      clienteId: pedido.clienteId,
      claseDeRecibo: parte.clase,
      grupoDePagoId,
      numeracionId: numero.numeracionId,
      numero: numero.numero,
      anioDeNumero: numero.anio,
      numeroImpreso: numero.numeroImpreso,
      forma: 'caja',
      fecha: revisado.fecha,
      montoCentavos: parte.montoCentavos,
      movimientoId: null,
      anticipo: revisado.anticipo,
      caja: { cajaId: movimiento.instantanea().cajaId, movimientoDeCajaId: movimiento.id.valor },
    };
  }

  /** Un documento fiscal con aplicaciones ya no se puede eliminar en el Libro. */
  private async avisarALibroDeVentas(operador: Operador, { cargos }: PagoRevisado, { lineas }: ParteDelPago) {
    for (const { cargoId } of lineas) {
      const { documentoId } = cargos.get(cargoId)!.documento;
      if (documentoId) await this.dependencias.libro.marcar(operador, documentoId, true);
    }
  }

  private evento(operador: Operador, cobro: CobroNuevo, parte: ParteDelPago): CobroRegistrado {
    return new CobroRegistrado({
      cobroId: cobro.id,
      empresaId: operador.empresaId,
      clienteId: cobro.clienteId,
      forma: cobro.forma,
      medio: cobro.medio,
      fecha: cobro.fecha,
      montoCentavos: cobro.montoCentavos,
      movimientoId: null,
      cuentaBancariaId: null,
      destinoDelDinero: destinoDelDinero(cobro),
      aplicaciones: parte.lineas.map(({ cargoId, montoCentavos }) => ({ cargoId, montoCentavos, fecha: cobro.fecha })),
      retenciones: [],
      saldoAFavorCentavos: saldoAFavorDelCobro(cobro.montoCentavos, parte.lineas),
      esAnticipo: cobro.anticipo !== null,
    });
  }
}
