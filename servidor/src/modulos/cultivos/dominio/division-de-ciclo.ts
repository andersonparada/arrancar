import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { esFechaValida } from './datos-de-ciclo.js';
import { DivisionInvalida, DivisionYaAnulada } from './errores-de-divisiones.js';

export type DivisionId = Identificador<'DivisionDeCiclo'>;
export type EstadoDeDivision = 'vigente' | 'anulada';
/** Qué pasa con un costo que llega tarde a un ciclo dividido: repartirlo entre los dos ciclos o dejarlo en el origen. */
export type PoliticaDeCostoTardio = 'repartir' | 'al_origen';

/** Lo que pasó al ciclo nuevo de un rubro. */
export interface RenglonDeDivision {
  id: Identificador<'RenglonDeDivision'>;
  rubroId: string;
  montoCentavos: number;
}

/** Lo que un costo tardío movió de un rubro de la división (con signo: positivo es más costo para el ciclo nuevo). */
export interface RenglonDeAjuste {
  id: string;
  rubroId: string;
  montoCentavos: number;
  /**
   * `a_variacion`: el ciclo nuevo ya estaba cerrado y su parte fue a variación de producción agrícola.
   * `desde_variacion`: el origen estaba cerrado y el ciclo nuevo recibió su parte desde la variación.
   */
  tratamiento: 'al_ciclo' | 'a_variacion' | 'desde_variacion';
}

/** Lo que se decide al dividir: entre qué ciclos, desde cuándo, cuánta área y cuánto costo de cada rubro. */
export interface DatosDeDivision {
  localidadId: string;
  cicloDeOrigenId: string;
  cicloNuevoId: string;
  fecha: string;
  areaTrasladadaCentesimas: number;
  areaDelOrigenCentesimas: number;
  renglones: Array<{ rubroId: string; montoCentavos: number }>;
  /** La vigente al dividir; sin ella, `repartir`. No cambia durante la vida de la división. */
  politicaDeCostoTardio?: PoliticaDeCostoTardio;
}

export interface AnulacionDeDivision {
  fecha: string;
  motivo: string;
}

export interface PropiedadesDeDivision extends Omit<DatosDeDivision, 'renglones' | 'politicaDeCostoTardio'> {
  politicaDeCostoTardio: PoliticaDeCostoTardio;
  id: DivisionId;
  empresaId: Identificador<'Empresa'>;
  renglones: RenglonDeDivision[];
  /** Lo que los costos tardíos movieron después (CU-6e); solo se leen, los escribe el reparto en la base. */
  ajustes: RenglonDeAjuste[];
  /** La suma de los renglones. */
  montoCentavos: number;
  estado: EstadoDeDivision;
  anulacion: AnulacionDeDivision | null;
}

function exigirFecha(texto: string, campo: string): void {
  if (!esFechaValida(texto)) throw new DivisionInvalida(`"${campo}" debe ser una fecha válida.`);
}

function exigirDatosValidos(datos: DatosDeDivision): void {
  exigirFecha(datos.fecha, 'Fecha de la división');
  if (datos.cicloDeOrigenId === datos.cicloNuevoId) throw new DivisionInvalida('Un ciclo no se divide en sí mismo.');
  const { areaTrasladadaCentesimas: pasa, areaDelOrigenCentesimas: origen } = datos;
  if (!Number.isInteger(pasa) || pasa <= 0 || pasa >= origen)
    throw new DivisionInvalida('El área que pasa debe ser mayor que cero y menor que la del origen.');
  const rubros = new Set(datos.renglones.map((renglon) => renglon.rubroId));
  if (rubros.size !== datos.renglones.length) throw new DivisionInvalida('Un rubro aparece más de una vez.');
  if (datos.renglones.some((r) => !Number.isSafeInteger(r.montoCentavos) || r.montoCentavos <= 0))
    throw new DivisionInvalida('Cada renglón de la división debe ser mayor que cero.');
}

/**
 * La división de un ciclo anual en dos (`diseno-cultivos.md` §22.3): cuándo se decidió, cuánta área pasó y cuánto costo,
 * rubro por rubro. Una vez registrada solo se anula.
 */
export class DivisionDeCiclo extends Entidad<DivisionId> {
  private constructor(private propiedades: PropiedadesDeDivision) {
    super(propiedades.id);
  }

  /** @throws DivisionInvalida si los datos no cumplen las reglas. */
  static registrar(empresaId: Identificador<'Empresa'>, datos: DatosDeDivision): DivisionDeCiclo {
    exigirDatosValidos(datos);
    return new DivisionDeCiclo({
      ...datos,
      politicaDeCostoTardio: datos.politicaDeCostoTardio ?? 'repartir',
      id: Identificador.nuevo(),
      empresaId,
      ajustes: [],
      renglones: datos.renglones.map((renglon) => ({ ...renglon, id: Identificador.nuevo() })),
      montoCentavos: datos.renglones.reduce((suma, renglon) => suma + renglon.montoCentavos, 0),
      estado: 'vigente',
      anulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeDivision): DivisionDeCiclo {
    return new DivisionDeCiclo(propiedades);
  }

  /**
   * @throws DivisionYaAnulada si ya estaba anulada.
   * @throws DivisionInvalida si falta el motivo, es muy largo o la fecha es anterior a la de la división.
   */
  anular(anulacion: AnulacionDeDivision): void {
    if (this.propiedades.estado === 'anulada') throw new DivisionYaAnulada();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new DivisionInvalida('El motivo de la anulación lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    if (anulacion.fecha < this.propiedades.fecha)
      throw new DivisionInvalida('La anulación no puede ser anterior a la fecha de la división.');
    this.propiedades = { ...this.propiedades, estado: 'anulada', anulacion: { ...anulacion, motivo } };
  }

  instantanea(): Readonly<PropiedadesDeDivision> {
    return { ...this.propiedades };
  }
}
