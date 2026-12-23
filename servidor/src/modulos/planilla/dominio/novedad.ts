import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeNovedad, EstadoDeNovedad, OrigenDeNovedad } from './datos-de-novedad.js';
import {
  NovedadDeUnaCuadrilla,
  NovedadDeUnDescuento,
  NovedadYaAnulada,
  NovedadYaTomada,
} from './errores-de-novedad.js';
import { validarNovedad, type LimitesDeNovedad } from './reglas-de-novedad.js';

export type NovedadId = Identificador<'Novedad'>;

/** Dónde cae la novedad: la localidad y el grupo de la condición vigente de la persona en la fecha (alcance). */
export interface UbicacionDeNovedad {
  localidadId: string;
  grupoDePagoId: string;
}

export interface PropiedadesDeNovedad extends DatosDeNovedad, UbicacionDeNovedad {
  id: NovedadId;
  empresaId: Identificador<'Empresa'>;
  origen: OrigenDeNovedad;
  moduloDeOrigen: string | null;
  documentoDeOrigenId: string | null;
  /** La fila del reparto de una cuadrilla; nula en las demás. */
  asistenteId: string | null;
  /** La planilla que la tomó al calcular. */
  planillaId: string | null;
  estado: EstadoDeNovedad;
}

/** Lo que un monto puesto por un descuento no lleva. */
const SIN_NADA_MAS = {
  clase: 'monto',
  motivoDeAusencia: null,
  cantidad: null,
  observaciones: null,
  periodoDePrestacion: null,
} as const;

/** Lo que un día o unas unidades del reparto no llevan. */
const SIN_MONTO = { motivoDeAusencia: null, monto: null, observaciones: null, periodoDePrestacion: null } as const;

export interface DatosDeNovedadDeCuadrilla extends UbicacionDeNovedad {
  trabajadorId: string;
  fecha: string;
  clase: 'dias' | 'unidades';
  conceptoId: string;
  cantidad: string;
  jornadaId: string;
  asistenteId: string;
}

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

  static reconstruir(propiedades: PropiedadesDeNovedad): Novedad {
    return new Novedad(propiedades);
  }

  /** @throws NovedadDeUnaCuadrilla, NovedadDeUnDescuento, NovedadYaAnulada si ya lo está; NovedadYaTomada si una planilla la usa. */
  anular(): void {
    if (this.propiedades.origen === 'cuadrilla') throw new NovedadDeUnaCuadrilla();
    if (this.propiedades.origen === 'descuentos') throw new NovedadDeUnDescuento();
    if (this.propiedades.estado === 'anulada') throw new NovedadYaAnulada();
    if (this.propiedades.planillaId !== null) throw new NovedadYaTomada();
    this.propiedades = { ...this.propiedades, estado: 'anulada' };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeNovedad> {
    return { ...this.propiedades };
  }
}
