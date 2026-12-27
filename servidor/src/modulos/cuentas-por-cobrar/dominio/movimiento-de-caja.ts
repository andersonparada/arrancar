import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { ClaseDeMedio, TipoDeMovimientoDeCaja } from './esperado-del-turno.js';
import {
  ConceptoNoCorresponde,
  DepositoSinBoleta,
  MedioNoPermitidoEnCaja,
  MovimientoInvalido,
  MovimientoNoSeAnula,
  MovimientoSinComprobante,
  MovimientoSinTransito,
  MovimientoYaAnulado,
  MovimientoYaConfirmado,
} from './errores-de-movimientos.js';
import { admiteElMedio, esDeTransito, llevaConcepto, superaElTope } from './reglas-de-movimientos.js';

export type MovimientoDeCajaId = Identificador<'MovimientoDeCaja'>;
export type ConfirmacionDeMovimiento = 'no_aplica' | 'en_transito' | 'confirmado' | 'rechazado';

const MONTO_MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

export interface PropiedadesDeMovimiento {
  id: MovimientoDeCajaId;
  empresaId: Identificador<'Empresa'>;
  turnoId: string;
  cajaId: string;
  numero: number;
  anioDeNumero: number;
  tipo: TipoDeMovimientoDeCaja;
  confirmacion: ConfirmacionDeMovimiento;
  confirmadoPor: string | null;
  autorizacionId: string | null;
  medioId: string;
  montoEnCentavos: number;
  conceptoId: string | null;
  descripcion: string | null;
  referencia: string | null;
  fotoArchivoId: string | null;
  documentoDeInventarioId: string | null;
  /** La nota de Bancos que confirmó el depósito (VCJ-10); solo un depósito la lleva. */
  movimientoDeBancoId: string | null;
  movimientoRelacionadoId: string | null;
  /** El pago de venta que esta devolución saca del turno de hoy. */
  pagoDeVentaId?: string | null;
  /** La devolución de una venta cuyo dinero saca del turno. */
  devolucionDeVentaId?: string | null;
  claveDeIdempotencia: string | null;
  /** La huella de lo pedido con esa clave; hoy solo la llevan los pagos en caja. */
  hashDelContenido: string | null;
  estado: 'vigente' | 'anulada';
}

/** Lo necesario para registrar un movimiento: lo que escribe la persona y lo que el servidor sabe del medio y el concepto. */
export interface DatosParaRegistrarMovimiento extends Omit<
  PropiedadesDeMovimiento,
  | 'id'
  | 'confirmacion'
  | 'confirmadoPor'
  | 'estado'
  | 'documentoDeInventarioId'
  | 'movimientoDeBancoId'
  | 'montoEnCentavos'
  | 'hashDelContenido'
> {
  hashDelContenido?: string | null;
  montoEnCentavos: number;
  claseDelMedio: ClaseDeMedio;
  /** De qué tipo es el concepto elegido, si eligió uno. */
  tipoDelConcepto: 'ingreso' | 'gasto' | null;
  /** Desde este monto (exclusive) el gasto y la compra exigen comprobante. */
  topeDeGastoEnCentavos: number;
}

function exigirTextoAcotado(valor: string | null, maximo: number, campo: string): string | null {
  const texto = valor?.trim() ?? '';
  if (texto === '') return null;
  if (texto.length > maximo) throw new MovimientoInvalido(`Hasta ${maximo} caracteres.`, campo);
  return texto;
}

function exigirMonto(centavos: number): void {
  if (!Number.isSafeInteger(centavos) || centavos <= 0 || centavos > MONTO_MAXIMO_EN_CENTAVOS) {
    throw new MovimientoInvalido('El monto es mayor que cero y cabe en la caja.', 'monto');
  }
}

function exigirConcepto(datos: DatosParaRegistrarMovimiento): void {
  if (llevaConcepto(datos.tipo)) {
    if (!datos.conceptoId) throw new MovimientoInvalido('Escoja el concepto del movimiento.', 'conceptoId');
    if (datos.tipoDelConcepto !== datos.tipo) throw new ConceptoNoCorresponde(datos.tipo);
  } else if (datos.conceptoId) {
    throw new ConceptoNoCorresponde(datos.tipo);
  }
}

/** Un ingreso, gasto, compra, retiro, depósito o traslado, o su reflejo en otra caja; el signo lo da el tipo. */
export class MovimientoDeCaja extends Entidad<MovimientoDeCajaId> {
  private constructor(private propiedades: PropiedadesDeMovimiento) {
    super(propiedades.id);
  }

  /**
   * @throws MovimientoInvalido, ConceptoNoCorresponde si el monto, el concepto o los textos no cumplen.
   * @throws MedioNoPermitidoEnCaja si el medio no es de los que admite el tipo.
   * @throws DepositoSinBoleta si el depósito no trae la foto de la boleta.
   * @throws MovimientoSinComprobante si el gasto o la compra pasan el tope sin la foto del comprobante.
   */
  static registrar(datos: DatosParaRegistrarMovimiento): MovimientoDeCaja {
    exigirMonto(datos.montoEnCentavos);
    exigirConcepto(datos);
    if (!admiteElMedio(datos.tipo, datos.claseDelMedio)) throw new MedioNoPermitidoEnCaja(datos.tipo);
    if (superaElTope(datos.tipo, datos.montoEnCentavos, datos.topeDeGastoEnCentavos) && !datos.fotoArchivoId) {
      throw new MovimientoSinComprobante();
    }
    if (datos.tipo === 'deposito' && !datos.fotoArchivoId) throw new DepositoSinBoleta();
    const { claseDelMedio: _clase, tipoDelConcepto: _tipo, topeDeGastoEnCentavos: _tope, ...resto } = datos;
    return new MovimientoDeCaja({
      ...resto,
      id: Identificador.nuevo(),
      hashDelContenido: resto.hashDelContenido ?? null,
      descripcion: exigirTextoAcotado(datos.descripcion, 200, 'descripcion'),
      referencia: exigirTextoAcotado(datos.referencia, 60, 'referencia'),
      confirmacion: esDeTransito(datos.tipo) ? 'en_transito' : 'no_aplica',
      confirmadoPor: null,
      documentoDeInventarioId: null,
      movimientoDeBancoId: null,
      estado: 'vigente',
    });
  }

  static reconstruir(propiedades: PropiedadesDeMovimiento): MovimientoDeCaja {
    return new MovimientoDeCaja(propiedades);
  }

  /** La compra de inventario queda ligada al documento de entrada que Inventarios registró. */
  asociarDocumento(documentoId: string): void {
    this.propiedades = { ...this.propiedades, documentoDeInventarioId: documentoId };
  }

  get estaEnTransito(): boolean {
    return this.propiedades.confirmacion === 'en_transito';
  }

  /** @throws MovimientoYaAnulado, MovimientoSinTransito, MovimientoYaConfirmado */
  private exigirEnTransito(): void {
    if (this.propiedades.estado === 'anulada') throw new MovimientoYaAnulado();
    if (!esDeTransito(this.propiedades.tipo)) throw new MovimientoSinTransito();
    if (!this.estaEnTransito) throw new MovimientoYaConfirmado();
  }

  /** Lo confirma otra persona; en un negocio de una sola, quien lo registró (lo decide el caso de uso). */
  confirmar(porUsuarioId: string): void {
    this.exigirEnTransito();
    this.propiedades = { ...this.propiedades, confirmacion: 'confirmado', confirmadoPor: porUsuarioId };
  }

  /**
   * Un depósito se confirma con la nota de Bancos que lo recibió (VCJ-10): queda ligado a ella.
   * @throws MovimientoSinTransito si no es un depósito; MovimientoYaConfirmado, MovimientoYaAnulado
   */
  confirmarConNotaDeBancos(porUsuarioId: string, movimientoDeBancoId: string): void {
    if (this.propiedades.tipo !== 'deposito') throw new MovimientoSinTransito();
    this.confirmar(porUsuarioId);
    this.propiedades = { ...this.propiedades, movimientoDeBancoId };
  }

  /** El dinero no se aceptó: vuelve a una caja por un contramovimiento. */
  rechazar(porUsuarioId: string): void {
    this.exigirEnTransito();
    this.propiedades = { ...this.propiedades, confirmacion: 'rechazado', confirmadoPor: porUsuarioId };
  }

  /**
   * Un movimiento se anula mientras su turno siga abierto (lo revisa el caso de uso). Un depósito o traslado no se
   * anula: se rechaza mientras está en tránsito. Lo que nació de otro movimiento (el reflejo de un traslado o su
   * contramovimiento) tampoco se anula por separado, ni el pago de un cliente: se anula desde su recibo. Una
   * devolución nace al anular una venta o un recibo y ya no se deshace desde Caja.
   * @throws MovimientoYaAnulado, MovimientoNoSeAnula
   */
  anular(): void {
    if (this.propiedades.estado === 'anulada') throw new MovimientoYaAnulado();
    if (esDeTransito(this.propiedades.tipo)) {
      throw new MovimientoNoSeAnula('Un depósito o un traslado se rechaza mientras está en tránsito: no se anula.');
    }
    if (this.propiedades.tipo === 'compra_de_inventario') {
      throw new MovimientoNoSeAnula('La compra de inventario se corrige desde Inventarios.');
    }
    if (this.propiedades.tipo === 'abono_de_cartera') {
      throw new MovimientoNoSeAnula('El pago de un cliente se anula desde su recibo, no desde la caja.');
    }
    if (this.propiedades.tipo === 'devolucion') {
      throw new MovimientoNoSeAnula(
        'Esta devolución nació al anular una venta o un recibo: no se anula aparte. Si el dinero no salió de la caja, registre de nuevo la venta o el pago del cliente.',
      );
    }
    if (this.propiedades.movimientoRelacionadoId) {
      throw new MovimientoNoSeAnula('Este movimiento nació de otro: no se anula por separado.');
    }
    this.propiedades = { ...this.propiedades, estado: 'anulada' };
  }

  /**
   * El pago de un cliente se anula junto con su recibo, mientras su turno siga abierto (lo revisa el caso de uso).
   * @throws MovimientoYaAnulado, MovimientoNoSeAnula si no es un pago de cliente.
   */
  anularDesdeElRecibo(): void {
    if (this.propiedades.estado === 'anulada') throw new MovimientoYaAnulado();
    if (this.propiedades.tipo !== 'abono_de_cartera') {
      throw new MovimientoNoSeAnula('Solo el pago de un cliente se anula desde su recibo.');
    }
    this.propiedades = { ...this.propiedades, estado: 'anulada' };
  }

  /**
   * La salida de una devolución de mercadería se deshace junto con ella, mientras su turno siga abierto.
   * @throws MovimientoYaAnulado, MovimientoNoSeAnula si no es una devolución de mercadería.
   */
  anularConSuDevolucion(): void {
    if (this.propiedades.estado === 'anulada') throw new MovimientoYaAnulado();
    if (!this.propiedades.devolucionDeVentaId) {
      throw new MovimientoNoSeAnula('Solo la salida de una devolución de mercadería se anula con ella.');
    }
    this.propiedades = { ...this.propiedades, estado: 'anulada' };
  }

  instantanea(): Readonly<PropiedadesDeMovimiento> {
    return { ...this.propiedades };
  }
}
