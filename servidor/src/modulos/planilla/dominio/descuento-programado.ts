import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  esCierreReversible,
  esCondonable,
  type CierreDelDescuento,
  type DatosDeDescuento,
  type DineroDeLaCaja,
  type EstadoDeDescuento,
  type PagoDeAnticipo,
} from './datos-de-descuento.js';
import { AbonoDeDescuentoCerrado } from './abonos/errores-de-abono.js';
import {
  AnticipoNoEstaPorPagar,
  AnticipoInformadoNoSube,
  AnticipoPagadoNoSeCorrige,
  DescuentoNoTerminado,
  DescuentoNoVigente,
  DescuentoYaAnulado,
  DescuentoYaTerminado,
  MontoTotalMenorQueLoCobrado,
  MontoTotalNoSeQuita,
} from './errores-de-descuento.js';
import type { OrigenDeCondonacion } from './condonacion.js';
import { validarDescuento } from './reglas-de-descuento.js';

/** Lo que una corrección deja de cobrar de un anticipo o una deuda con el patrono; quitar el monto total no se permite. */
function centavosQueDejaDeCobrar(antes: DatosDeDescuento, despues: DatosDeDescuento, cobrado: number): number {
  if (!esCondonable(antes.clase) || antes.montoTotalCentavos === null) return 0;
  if (despues.montoTotalCentavos === null) throw new MontoTotalNoSeQuita();
  if (despues.montoTotalCentavos < cobrado) throw new MontoTotalMenorQueLoCobrado();
  return Math.max(0, antes.montoTotalCentavos - despues.montoTotalCentavos);
}

/** Un anticipo no sube de monto: ya está informado a Contabilidad y el dinero nuevo se registra como otro anticipo. */
function exigirQueElAnticipoNoSuba(antes: DatosDeDescuento, despues: DatosDeDescuento): void {
  if (antes.clase !== 'anticipo') return;
  if ((despues.montoTotalCentavos ?? 0) > (antes.montoTotalCentavos ?? 0)) throw new AnticipoInformadoNoSube();
}

export type DescuentoProgramadoId = Identificador<'DescuentoProgramado'>;

/** Dónde cae el descuento: la localidad y el grupo de la condición de la persona al crearlo (alcance). */
export interface UbicacionDeDescuento {
  localidadId: string;
  grupoDePagoId: string;
}

/** La fecha de la anulación (la de su evento) y quién anuló. */
export interface Anulacion {
  fecha: string;
  usuarioId: string;
}

export interface PropiedadesDeDescuento extends DatosDeDescuento, UbicacionDeDescuento {
  id: DescuentoProgramadoId;
  empresaId: Identificador<'Empresa'>;
  estado: EstadoDeDescuento;
  /** Por qué se anuló o se terminó a mano. */
  motivo: string | null;
  /** El pago del anticipo, si lo hubo. */
  pago: PagoDeAnticipo | null;
  /** Por qué está terminado o anulado; `null` si no lo está (§37.14). */
  cierre: CierreDelDescuento | null;
  /** Marca de un descuento anulado porque se registró mal (§37.20); `null` o ausente en los demás. */
  porError?: AnulacionPorError | null;
  /** Cuándo y quién lo anuló; solo en un anulado (§37.29, 10). */
  anulacion?: Anulacion | null;
  /** Solo en un anticipo cargado por Excel como saldo inicial: ya se había entregado y no publica salida de dinero. */
  entregaAnterior?: EntregaAnterior | null;
}

/** La fecha real en que se entregó un anticipo cargado por Excel y, si se anotó, el número o la fecha del vale. */
export interface EntregaAnterior {
  fecha: string;
  vale: string | null;
}

/** En un anticipo sin Bancos ni retiro dice si el dinero salió de la caja y, si fue a otra persona, cuál es el correcto. */
export interface AnulacionPorError {
  dineroDeLaCaja: DineroDeLaCaja | null;
  corregidoEnDescuentoId: string | null;
}

/**
 * Un descuento programado de un trabajador (`docs/modulos/diseno-planilla.md` §3.10): un embargo, un anticipo, un
 * préstamo de tercero, una cuota sindical u otro descuento voluntario. Aquí, su ciclo de vida; los límites con que se
 * descuenta en cada planilla viven en `calculo/embargos.ts` y `calculo/descuentos-programados.ts`.
 */
export class DescuentoProgramado extends Entidad<DescuentoProgramadoId> {
  /** El estado con que se leyó: `guardar` no reescribe un estado que este objeto no cambió (otro pudo cambiarlo antes). */
  private readonly estadoAlCargar: EstadoDeDescuento;

  private constructor(private propiedades: PropiedadesDeDescuento) {
    super(propiedades.id);
    this.estadoAlCargar = propiedades.estado;
  }

  /** ¿Esta acción cambió el estado (terminar, anular, pagar)? Si no, guardar deja el estado y su motivo como están. */
  cambioElEstado(): boolean {
    return this.propiedades.estado !== this.estadoAlCargar;
  }

  /** @throws DescuentoInvalido o DescuentoSinAutorizacion si lo escrito no cumple. */
  static crear(
    empresaId: Identificador<'Empresa'>,
    datos: {
      datos: DatosDeDescuento;
      ubicacion: UbicacionDeDescuento;
      pago?: PagoDeAnticipo | null;
      entregaAnterior?: EntregaAnterior | null;
      /** Un anticipo que otra persona debe pagar: no se descuenta hasta que se pague. */
      porPagar?: boolean;
    },
  ): DescuentoProgramado {
    return new DescuentoProgramado({
      ...validarDescuento(datos.datos),
      ...datos.ubicacion,
      id: Identificador.nuevo(),
      empresaId,
      estado: datos.porPagar === true ? 'por_pagar' : 'vigente',
      motivo: null,
      pago: datos.pago ?? null,
      cierre: null,
      entregaAnterior: datos.entregaAnterior ?? null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeDescuento): DescuentoProgramado {
    return new DescuentoProgramado(propiedades);
  }

  /**
   * Cambia lo escrito (el trabajador y la clase no cambian). El caso de uso revisa antes que ninguna planilla lo haya
   * aplicado. En un anticipo o una deuda con el patrono no se quita el monto total, y bajarlo es condonar la diferencia:
   * la devuelve (en centavos) para que el caso de uso exija el control de condonar (§31.5 2). El monto nuevo no baja de lo
   * ya cobrado (`cobradoCentavos`: planillas aprobadas más abonos menos reintegros vigentes).
   * @returns los centavos que la corrección deja de cobrar (0 si no baja el monto total).
   * @throws DescuentoNoVigente, AnticipoPagadoNoSeCorrige, AnticipoInformadoNoSube, MontoTotalNoSeQuita, MontoTotalMenorQueLoCobrado, DescuentoInvalido, AnticipoInvalido o
   *   DescuentoSinAutorizacion.
   */
  corregir(datos: DatosDeDescuento, cobradoCentavos = 0): number {
    this.exigirVigente();
    if (this.propiedades.pago !== null) throw new AnticipoPagadoNoSeCorrige();
    const { trabajadorId, clase } = this.propiedades;
    const reducido = centavosQueDejaDeCobrar(this.propiedades, datos, cobradoCentavos);
    exigirQueElAnticipoNoSuba(this.propiedades, datos);
    const { periodosMinimosDelPlan, constancia } = this.propiedades;
    const conArchivo =
      datos.constancia === null ? null : { ...datos.constancia, archivoId: constancia?.archivoId ?? null };
    const nuevos = validarDescuento({ ...datos, trabajadorId, clase, periodosMinimosDelPlan, constancia: conArchivo });
    this.propiedades = { ...this.propiedades, ...nuevos };
    return reducido;
  }

  /**
   * Devuelve a lo de antes lo que espera la autorización de otra persona (embargos, §43.6): la corrección guarda lo demás.
   */
  conservar(anterior: Partial<DatosDeDescuento>): void {
    this.propiedades = { ...this.propiedades, ...anterior };
  }

  /** Lo deja en la localidad y el grupo donde está hoy la ficha de la persona. */
  ubicar(ubicacion: UbicacionDeDescuento): void {
    this.propiedades = { ...this.propiedades, ...ubicacion };
  }

  /**
   * Registra el pago de un anticipo «por pagar» y desde ahora se descuenta. El plan de descuento (CT art. 99) empieza con
   * la fecha del pago, no con la del registro: nada se descuenta de lo que aún no se entregó (CT arts. 62 y 100).
   * @throws AnticipoNoEstaPorPagar
   */
  pagar(pago: PagoDeAnticipo): void {
    if (this.propiedades.estado !== 'por_pagar') throw new AnticipoNoEstaPorPagar();
    const fechaDeInicio = pago.fecha > this.propiedades.fechaDeInicio ? pago.fecha : this.propiedades.fechaDeInicio;
    this.propiedades = { ...this.propiedades, estado: 'vigente', pago, fechaDeInicio };
  }

  /**
   * La entrega se marcó por error: el anticipo vuelve a «por pagar» sin datos de pago. La fecha de inicio que corrió la
   * entrega se conserva; al pagarlo de nuevo se toma la mayor.
   * @throws DescuentoNoVigente
   */
  deshacerPago(): void {
    this.exigirVigente();
    this.propiedades = { ...this.propiedades, estado: 'por_pagar', pago: null };
  }

  /**
   * Lo deja de descontar sin borrarlo: lo ya descontado se conserva. Guarda la causa del cierre; cada cierre sobrescribe la
   * anterior.
   * @throws DescuentoNoVigente
   */
  terminar(motivo: string, cierre: CierreDelDescuento): void {
    this.exigirVigente();
    this.propiedades = { ...this.propiedades, estado: 'terminado', motivo, cierre };
  }

  /**
   * Vuelve a vigente un descuento que un abono o una planilla había terminado, porque ese cierre se deshizo y el saldo
   * volvió a ser mayor que cero (§37.4). Solo la causa del cierre lo permite: una condonación, una anulación o un
   * finiquito nunca se reabren como efecto de otra acción (§37.14). Borra la causa.
   * @throws DescuentoNoTerminado o AbonoDeDescuentoCerrado
   */
  reabrir(): void {
    if (this.propiedades.estado !== 'terminado') throw new DescuentoNoTerminado(this.propiedades.estado);
    if (this.propiedades.cierre === null || !esCierreReversible(this.propiedades.cierre.causa)) {
      throw new AbonoDeDescuentoCerrado();
    }
    this.propiedades = { ...this.propiedades, estado: 'vigente', motivo: null, cierre: null };
  }

  /**
   * Deshace el cierre o la rebaja que hizo una condonación registrada por error (§37.20): terminar o anular vuelven a
   * vigente; bajar el monto lo devuelve al total y, si una planilla o un abono lo habían terminado, también vuelve a
   * vigente. La cuota y los períodos del plan no cambian. La base comprueba que la condonación se anule en la misma
   * transacción.
   */
  reabrirPorCondonacionAnulada(condonacion: { origen: OrigenDeCondonacion; montoCentavos: number | null }): void {
    const { origen, montoCentavos } = condonacion;
    const { estado, cierre, montoTotalCentavos } = this.propiedades;
    const reducido = origen === 'corregir' ? (montoCentavos ?? 0) : 0;
    const reabre =
      origen !== 'corregir' || (estado === 'terminado' && cierre !== null && esCierreReversible(cierre.causa));
    this.propiedades = {
      ...this.propiedades,
      ...(montoTotalCentavos === null ? {} : { montoTotalCentavos: montoTotalCentavos + reducido }),
      ...(reabre ? { estado: 'vigente' as const, motivo: null, cierre: null, anulacion: null } : {}),
    };
  }

  /**
   * Lo anula como si no hubiera existido; el caso de uso revisa antes que ninguna planilla lo aplicó. Un descuento
   * terminado es un estado de cierre y no se anula: se anula la planilla que lo cerró o se registra un movimiento contrario.
   * @throws DescuentoYaAnulado o DescuentoYaTerminado
   */
  anular(motivo: string, anulacion: Anulacion): void {
    if (this.propiedades.estado === 'anulado') throw new DescuentoYaAnulado();
    if (this.propiedades.estado === 'terminado') throw new DescuentoYaTerminado();
    this.propiedades = {
      ...this.propiedades,
      estado: 'anulado',
      motivo,
      cierre: { causa: 'anulacion', abonoId: null },
      anulacion,
    };
  }

  /** Si la reversa en Bancos quedó con otra fecha, la anulación lleva esa: la misma del evento contable. */
  fecharAnulacion(fecha: string): void {
    if (this.propiedades.anulacion) {
      this.propiedades = { ...this.propiedades, anulacion: { ...this.propiedades.anulacion, fecha } };
    }
  }

  /** Solo en la misma acción que lo anula: la base no deja poner ni cambiar la marca después. */
  marcarErrorDeRegistro(marca: AnulacionPorError): void {
    this.propiedades = { ...this.propiedades, porError: marca };
  }

  private exigirVigente(): void {
    if (this.propiedades.estado !== 'vigente') throw new DescuentoNoVigente(this.propiedades.estado);
  }

  instantanea(): Readonly<PropiedadesDeDescuento> {
    return { ...this.propiedades };
  }
}
