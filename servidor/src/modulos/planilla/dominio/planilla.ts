import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { esDePrestacionAnual, type DatosDePlanilla, type EstadoDePlanilla } from './datos-de-planilla.js';
import { NovedadNoAdmitidaEnPrestacion } from './errores-de-prestacion.js';
import type { DecisionDeAprobacion } from './aprobacion-de-planilla.js';
import {
  PlanillaConPagos,
  PlanillaInvalida,
  PlanillaNoAprobada,
  PlanillaNoCalculada,
  PlanillaNoEditable,
} from './errores-de-planilla.js';
import { primerDiaDelMes } from './periodos-de-planilla.js';
import { ESTADO_INICIAL_DE_PLANILLA, validarDatosDePlanilla } from './validacion-de-planilla.js';

export type PlanillaId = Identificador<'Planilla'>;

/** Los totales de una planilla, con dos decimales (suma de los de sus recibos). */
export interface TotalesDePlanilla {
  totalDevengado: string;
  totalDescuentos: string;
  totalNeto: string;
  totalAportes: string;
  totalProvisiones: string;
}

/** Lo que una planilla guarda: sus datos de creación, su correlativo y el estado con sus totales (en texto, 2 decimales). */
export interface PropiedadesDePlanilla extends DatosDePlanilla, TotalesDePlanilla {
  id: PlanillaId;
  empresaId: Identificador<'Empresa'>;
  numero: number;
  anio: number;
  estado: EstadoDePlanilla;
  calculadaPor: string | null;
  calculadaEn: Date | null;
  aprobadaPor: string | null;
  aprobadaEn: Date | null;
  motivoBajoMinimo: string | null;
  motivoSinDocumento: string | null;
  aprobadaPorLaMismaPersona: boolean;
  anuladaPor: string | null;
  anuladaEn: Date | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}

/** Lo que el correlativo asigna al crearla. */
export interface NumeracionDePlanilla {
  numero: number;
  anio: number;
}

/** Quién y cuándo hizo un cambio que deja constancia, con los totales si la acción los cambia. */
export interface ConstanciaDeCambio {
  usuarioId: string;
  en: Date;
}

/** Una planilla de un grupo de pago y un período. Sus reglas de ciclo de vida van aquí, en el dominio. */
export class Planilla extends Entidad<PlanillaId> {
  private constructor(private propiedades: PropiedadesDePlanilla) {
    super(propiedades.id);
  }

  /** @throws PlanillaInvalida si las fechas, el tipo o la planilla complementada no cumplen las reglas. */
  static crear(
    empresaId: Identificador<'Empresa'>,
    { datos, numeracion }: { datos: DatosDePlanilla; numeracion: NumeracionDePlanilla },
  ): Planilla {
    validarDatosDePlanilla(datos);
    return new Planilla({
      ...datos,
      ...numeracion,
      ...ESTADO_INICIAL_DE_PLANILLA,
      id: Identificador.nuevo(),
      empresaId,
    });
  }

  /**
   * Una complementaria del mismo período y grupo de una ordinaria ya aprobada: lleva lo que se olvidó (§3.7).
   * @throws PlanillaInvalida si la original no es una ordinaria aprobada o pagada.
   */
  static crearComplementaria(
    original: Readonly<PropiedadesDePlanilla>,
    { numeracion, fechaDePago }: { numeracion: NumeracionDePlanilla; fechaDePago: string },
  ): Planilla {
    const cerrada = original.estado === 'aprobada' || original.estado === 'pagada';
    if (original.tipo !== 'ordinaria' || !cerrada) {
      throw new PlanillaInvalida('Una complementaria completa una planilla ordinaria que ya está aprobada.');
    }
    const { grupoDePagoId, desde, hasta, fechaDeDevengo, mesDeSeguridadSocial, localidadId } = original;
    const datos = { grupoDePagoId, desde, hasta, fechaDeDevengo, mesDeSeguridadSocial, localidadId };
    return Planilla.crear(original.empresaId, {
      datos: { ...datos, tipo: 'complementaria', complementaA: original.id.valor, fechaDePago },
      numeracion,
    });
  }

  static reconstruir(propiedades: PropiedadesDePlanilla): Planilla {
    return new Planilla(propiedades);
  }

  /** Solo un borrador admite novedades y cambios de datos. @throws PlanillaNoEditable */
  exigirBorrador(): void {
    if (this.propiedades.estado !== 'borrador') throw new PlanillaNoEditable(this.propiedades.estado);
  }

  /**
   * Solo la de vacaciones, en borrador: se paga antes de salir, así que devengo y mes del IGSS van con la fecha de pago.
   * @throws PlanillaNoEditable o PlanillaInvalida.
   */
  cambiarFechaDePago(fechaDePago: string): void {
    this.exigirBorrador();
    if (this.propiedades.tipo !== 'vacaciones') {
      throw new PlanillaInvalida('Solo se cambia la fecha de pago de una planilla de vacaciones.');
    }
    const mesDeSeguridadSocial = primerDiaDelMes(fechaDePago);
    this.propiedades = { ...this.propiedades, fechaDePago, fechaDeDevengo: fechaDePago, mesDeSeguridadSocial };
    validarDatosDePlanilla(this.propiedades);
  }

  /** La de una prestación anual no admite novedades. @throws PlanillaNoEditable o NovedadNoAdmitidaEnPrestacion */
  exigirBorradorParaNovedades(): void {
    this.exigirBorrador();
    if (esDePrestacionAnual(this.propiedades.tipo)) throw new NovedadNoAdmitidaEnPrestacion();
  }

  /**
   * La de una prestación anual, antes de volver a calcularla, pasa a otra fecha de pago; con ella van todas sus fechas.
   * @throws PlanillaNoEditable o PlanillaInvalida.
   */
  reprogramarPrestacion(fecha: string): void {
    this.exigirCalculable();
    if (!esDePrestacionAnual(this.propiedades.tipo)) {
      throw new PlanillaInvalida('Solo se reprograma la planilla de una prestación anual.');
    }
    const fechas = { desde: fecha, hasta: fecha, fechaDePago: fecha, fechaDeDevengo: fecha };
    const nueva = { ...this.propiedades, ...fechas, mesDeSeguridadSocial: primerDiaDelMes(fecha) };
    validarDatosDePlanilla(nueva);
    this.propiedades = nueva;
  }

  /** Se calcula (o se recalcula) un borrador o una calculada. @throws PlanillaNoEditable */
  exigirCalculable(): void {
    const { estado } = this.propiedades;
    if (estado !== 'borrador' && estado !== 'calculada') throw new PlanillaNoEditable(estado);
  }

  /** @throws PlanillaNoCalculada */
  exigirCalculada(): void {
    if (this.propiedades.estado !== 'calculada') throw new PlanillaNoCalculada(this.propiedades.estado);
  }

  /** Deja guardado el cálculo: queda calculada, con sus totales y quien la calculó. @throws PlanillaNoEditable */
  marcarCalculada(constancia: ConstanciaDeCambio, totales: TotalesDePlanilla): void {
    this.exigirCalculable();
    this.propiedades = { ...this.propiedades, ...totales, ...this.alCalcular(constancia), estado: 'calculada' };
  }

  /**
   * Un ajuste de línea cambia los totales y deja como responsable a quien lo hizo. `calculadaEn` no se mueve: es cuándo se
   * leyeron los datos, y lo registrado después (un goce, un descuento) no lo ha visto el cálculo.
   * @throws PlanillaNoCalculada
   */
  registrarAjuste(constancia: ConstanciaDeCambio, totales: TotalesDePlanilla): void {
    this.exigirCalculada();
    this.propiedades = { ...this.propiedades, ...totales, calculadaPor: constancia.usuarioId };
  }

  /** Vuelve a borrador para agregar novedades o trabajadores; los totales quedan en cero hasta el nuevo cálculo. */
  volverABorrador(): void {
    this.exigirCalculada();
    const { totalDevengado, totalDescuentos, totalNeto, totalAportes, totalProvisiones } = ESTADO_INICIAL_DE_PLANILLA;
    const totales = { totalDevengado, totalDescuentos, totalNeto, totalAportes, totalProvisiones };
    this.propiedades = {
      ...this.propiedades,
      ...totales,
      estado: 'borrador',
      calculadaPor: null,
      calculadaEn: null,
    };
  }

  /** Aprueba una planilla calculada con lo que decidió `decidirAprobacion`. @throws PlanillaNoCalculada */
  aprobar(constancia: ConstanciaDeCambio, decision: DecisionDeAprobacion): void {
    this.exigirCalculada();
    this.propiedades = {
      ...this.propiedades,
      ...decision,
      estado: 'aprobada',
      aprobadaPor: constancia.usuarioId,
      aprobadaEn: constancia.en,
    };
  }

  /** Con todos sus recibos pagados pasa a `pagada`; al anular un pago vuelve a `aprobada`. @throws PlanillaNoAprobada */
  marcarPagada(pagada: boolean): void {
    const { estado } = this.propiedades;
    const nuevo = pagada ? 'pagada' : 'aprobada';
    if (estado === nuevo) return;
    if (estado !== 'aprobada' && estado !== 'pagada') throw new PlanillaNoAprobada(estado);
    this.propiedades = { ...this.propiedades, estado: nuevo };
  }

  /**
   * Anula una planilla aprobada, con la fecha contable de la anulación y su motivo.
   * @throws PlanillaConPagos si ya está pagada; PlanillaNoAprobada si está en otro estado.
   */
  anular(constancia: ConstanciaDeCambio, anulacion: { fecha: string; motivo: string }): void {
    const { estado } = this.propiedades;
    if (estado === 'pagada') throw new PlanillaConPagos();
    if (estado !== 'aprobada') throw new PlanillaNoAprobada(estado);
    this.propiedades = {
      ...this.propiedades,
      estado: 'anulada',
      anuladaPor: constancia.usuarioId,
      anuladaEn: constancia.en,
      fechaDeAnulacion: anulacion.fecha,
      motivoDeAnulacion: anulacion.motivo,
    };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDePlanilla> {
    return { ...this.propiedades };
  }

  private alCalcular({ usuarioId, en }: ConstanciaDeCambio) {
    return { calculadaPor: usuarioId, calculadaEn: en };
  }
}
