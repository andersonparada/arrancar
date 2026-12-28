import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  MOTIVO_VACACIONES,
  type DatosDeNovedad,
  type EstadoDeNovedad,
  type OrigenDeNovedad,
  type PagoDeVacaciones,
} from './datos-de-novedad.js';
import {
  FaltaYaTomada,
  NovedadDeUnaCuadrilla,
  NovedadDeUnDescuento,
  NovedadDelDiaDeCuadrilla,
  NovedadYaAnulada,
  NovedadYaTomada,
  VacacionesYaEnPlanilla,
} from './errores-de-novedad.js';
import { validarNovedad, type LimitesDeNovedad } from './reglas-de-novedad.js';
import type {
  DatosDelGoceDeVacaciones,
  DatosDeMontoDeRevision,
  DatosDeNovedadDeCuadrilla,
  DatosDeNovedadDelDia,
  UbicacionDeNovedad,
} from './datos-de-novedades-generadas.js';

export type * from './datos-de-novedades-generadas.js';

export type NovedadId = Identificador<'Novedad'>;

/** Dónde cae la novedad: la localidad y el grupo de la condición vigente de la persona en la fecha (alcance). */
export interface PropiedadesDeNovedad extends DatosDeNovedad, UbicacionDeNovedad {
  id: NovedadId;
  empresaId: Identificador<'Empresa'>;
  origen: OrigenDeNovedad;
  moduloDeOrigen: string | null;
  documentoDeOrigenId: string | null;
  /** La fila del reparto de una cuadrilla; nula en las demás. */
  asistenteId: string | null;
  /** Precio copiado al guardar el día (PL-DIA): con valor, manda sobre el pactado. */
  precio: string | null;
  /** Fracción de día que aporta una tarea o unas horas ordinarias; nula: la de siempre. */
  parteDelDia: string | null;
  /** Parte del día que se debe aunque no se trabajara, porque la cortó la empresa. */
  parteGarantizada: string | null;
  /** La asistencia del día de la que nació; nula en las demás. */
  asistenciaDelDiaId: string | null;
  /** La planilla que la tomó al calcular. */
  planillaId: string | null;
  estado: EstadoDeNovedad;
  /** Solo en el goce de vacaciones. */
  diasHabiles?: string | null;
  pagoDeVacaciones?: PagoDeVacaciones | null;
  /** «Descansó otro día de esa semana»: con ella, el día anotado en su descanso es común (BONI-1). */
  descansoMovidoA?: string | null;
  /** En las horas con recargo de un destajo: lo producido y su unidad. */
  producido?: string | null;
  unidadProducida?: string | null;
}

/** Lo que un monto puesto por un descuento no lleva. */
const SIN_NADA_MAS = {
  clase: 'monto',
  motivoDeAusencia: null,
  cantidad: null,
  observaciones: null,
  periodoDePrestacion: null,
} as const;

/** Lo que solo trae lo que nace de El día de la cuadrilla. */
const SIN_DIA = { precio: null, parteDelDia: null, parteGarantizada: null, asistenciaDelDiaId: null } as const;

/** Lo que un día o unas unidades del reparto no llevan. */
const SIN_MONTO = { motivoDeAusencia: null, monto: null, observaciones: null, periodoDePrestacion: null } as const;

/** Una novedad de un trabajador en una fecha. Sus topes van en `reglas-de-novedad.ts`; aquí, su ciclo de vida. */
export class Novedad extends Entidad<NovedadId> {
  private constructor(private propiedades: PropiedadesDeNovedad) {
    super(propiedades.id);
  }

  /** Una novedad escrita a mano, ya revisada contra sus topes. @throws NovedadInvalida */
  static crear(
    empresaId: Identificador<'Empresa'>,
    { datos, limites, ubicacion }: { datos: DatosDeNovedad; limites: LimitesDeNovedad; ubicacion: UbicacionDeNovedad },
  ): Novedad {
    return new Novedad({
      ...validarNovedad(datos, limites),
      ...ubicacion,
      ...SIN_DIA,
      id: Identificador.nuevo(),
      empresaId,
      origen: 'manual',
      moduloDeOrigen: null,
      documentoDeOrigenId: null,
      asistenteId: null,
      planillaId: null,
      estado: 'vigente',
    });
  }

  /**
   * El monto que Planilla misma pone al condonar una deuda o reintegrar un descuento (PL-8d): lleva el documento que la
   * originó y no se edita ni se anula desde Novedades.
   */
  static deUnDescuento(
    empresaId: Identificador<'Empresa'>,
    datos: UbicacionDeNovedad & {
      trabajadorId: string;
      conceptoId: string;
      fecha: string;
      monto: string;
      documentoId: string;
    },
  ): Novedad {
    const { documentoId, ...resto } = datos;
    return new Novedad({
      ...resto,
      ...SIN_NADA_MAS,
      ...SIN_DIA,
      id: Identificador.nuevo(),
      empresaId,
      origen: 'descuentos',
      moduloDeOrigen: 'planilla',
      documentoDeOrigenId: documentoId,
      asistenteId: null,
      planillaId: null,
      estado: 'vigente',
    });
  }

  /**
   * Los días o las unidades que a una persona le tocan del reparto de una jornada (§39.6): ya vienen revisados contra la
   * jornada y contra el tope de un día por fecha, y solo se cambian desde ella.
   */
  static deUnaCuadrilla(empresaId: Identificador<'Empresa'>, datos: DatosDeNovedadDeCuadrilla): Novedad {
    const { jornadaId, asistenteId, ...resto } = datos;
    return new Novedad({
      ...resto,
      ...SIN_MONTO,
      ...SIN_DIA,
      id: Identificador.nuevo(),
      empresaId,
      origen: 'cuadrilla',
      moduloDeOrigen: 'planilla',
      documentoDeOrigenId: jornadaId,
      asistenteId,
      planillaId: null,
      estado: 'vigente',
    });
  }

  /**
   * Lo que nace de El día de la cuadrilla (PL-DIA): ya viene repartido y con el precio copiado, y solo se cambia desde el
   * día. La localidad y el grupo son los de la condición de la persona.
   */
  static delDiaDeCuadrilla(empresaId: Identificador<'Empresa'>, datos: DatosDeNovedadDelDia): Novedad {
    return new Novedad({
      ...datos,
      ...SIN_MONTO,
      id: Identificador.nuevo(),
      empresaId,
      origen: 'dia_de_cuadrilla',
      moduloDeOrigen: 'planilla',
      asistenteId: null,
      planillaId: null,
      estado: 'vigente',
    });
  }

  /**
   * El monto con que la oficina paga aparte algo que revisó de un día (§7.5): se anula y se corrige desde el día. La
   * revisión es su documento de origen.
   */
  static montoDeUnaRevision(empresaId: Identificador<'Empresa'>, datos: DatosDeMontoDeRevision): Novedad {
    return new Novedad({
      ...datos,
      ...SIN_NADA_MAS,
      ...SIN_DIA,
      asistenciaDelDiaId: datos.asistenciaDelDiaId,
      id: Identificador.nuevo(),
      empresaId,
      origen: 'dia_de_cuadrilla',
      moduloDeOrigen: 'planilla',
      asistenteId: null,
      planillaId: null,
      estado: 'vigente',
    });
  }

  /** El goce de vacaciones (GOCE-1): una ausencia cuyos días ya vienen calculados desde su primer día. */
  static deVacaciones(empresaId: Identificador<'Empresa'>, datos: DatosDelGoceDeVacaciones): Novedad {
    return new Novedad({
      ...datos,
      ...SIN_DIA,
      clase: 'ausencia',
      motivoDeAusencia: MOTIVO_VACACIONES,
      conceptoId: null,
      monto: null,
      periodoDePrestacion: null,
      id: Identificador.nuevo(),
      empresaId,
      origen: 'manual',
      moduloDeOrigen: null,
      documentoDeOrigenId: null,
      asistenteId: null,
      planillaId: null,
      estado: 'vigente',
    });
  }

  static reconstruir(propiedades: PropiedadesDeNovedad): Novedad {
    return new Novedad(propiedades);
  }

  /** @throws NovedadDeUnaCuadrilla, NovedadDeUnDescuento, NovedadDelDiaDeCuadrilla, NovedadYaAnulada si ya lo está; NovedadYaTomada si una planilla la usa. */
  anular(): void {
    if (this.propiedades.origen === 'cuadrilla') throw new NovedadDeUnaCuadrilla();
    if (this.propiedades.origen === 'descuentos') throw new NovedadDeUnDescuento();
    if (this.propiedades.origen === 'dia_de_cuadrilla') throw new NovedadDelDiaDeCuadrilla();
    if (this.propiedades.estado === 'anulada') throw new NovedadYaAnulada();
    if (this.propiedades.planillaId !== null) throw this.yaEnPlanilla();
    this.propiedades = { ...this.propiedades, estado: 'anulada' };
  }

  /** La persona descansó otro día de esa semana: no cambia lo anotado, solo deja de pedir recargo. */
  descansoEn(fecha: string): void {
    this.propiedades = { ...this.propiedades, descansoMovidoA: fecha };
  }

  /** La hora de lo pagado ese día, para que las horas con recargo paguen eso más su mitad. */
  conPrecioDeLoPagado(precio: string): void {
    this.propiedades = { ...this.propiedades, precio };
  }

  /** Las horas con recargo salen de un destajo: el recibo dice lo producido. */
  deLoProducido({ cantidad, unidad }: { cantidad: string; unidad: string }): void {
    this.propiedades = { ...this.propiedades, producido: cantidad, unidadProducida: unidad };
  }

  private yaEnPlanilla(): NovedadYaTomada {
    const { motivoDeAusencia } = this.propiedades;
    if (motivoDeAusencia === 'injustificada') return new FaltaYaTomada();
    return motivoDeAusencia === MOTIVO_VACACIONES ? new VacacionesYaEnPlanilla() : new NovedadYaTomada();
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeNovedad> {
    return { ...this.propiedades };
  }
}
