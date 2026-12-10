import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { EspecieDistintaDelLote, LoteCerrado, LoteInvalido, type HistoriaDelLote } from './errores-de-lotes.js';
import type { Especie } from './especies.js';
import type { EstadoDeLote, FinalidadDeLote } from './finalidades-de-lote.js';
import { datosDeLoteValidos, exigirInicioConLaHistoria } from './reglas-del-lote.js';

export type LoteId = Identificador<'Lote'>;

/** Lo que se corrige de un lote mientras vive: ni la finca ni la especie cambian (la finca solo con un traslado). */
export interface DatosEditablesDeLote {
  codigo: string;
  nombre: string;
  finalidad: FinalidadDeLote;
  fechaDeInicio: string;
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
  fechaObjetivo: string | null;
  observaciones: string | null;
}

/** Lo que se escribe al crear un lote. */
export interface DatosDeLote extends DatosEditablesDeLote {
  especie: Especie;
  localidadId: string;
}

export interface PropiedadesDeLote extends DatosDeLote {
  id: LoteId;
  empresaId: Identificador<'Empresa'>;
  estado: EstadoDeLote;
  fechaDeCierre: string | null;
}

/** Grupo de manejo de una finca y una especie; con metas es un plan de levante. Sus reglas van aquí. */
export class Lote extends Entidad<LoteId> {
  private constructor(private propiedades: PropiedadesDeLote) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeLote): Lote {
    return new Lote({
      ...datos,
      ...datosDeLoteValidos(datos),
      empresaId,
      id: Identificador.nuevo(),
      estado: 'abierto',
      fechaDeCierre: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeLote): Lote {
    return new Lote(propiedades);
  }

  /** @throws LoteCerrado si está cerrado; LoteInvalido si un dato no cumple o el inicio deja afuera su historia. */
  cambiarDatos(datos: DatosEditablesDeLote, historia: HistoriaDelLote): void {
    this.exigirAbierto();
    exigirInicioConLaHistoria(datos.fechaDeInicio, historia);
    this.propiedades = { ...this.propiedades, ...datos, ...datosDeLoteValidos(datos) };
  }

  /** @throws CambioSinEfecto si ya estaba cerrado; LoteInvalido si la fecha es anterior al inicio o a la última salida. */
  cerrar(fecha: string, historia: HistoriaDelLote): void {
    if (this.propiedades.estado === 'cerrado') throw new CambioSinEfecto('El lote ya está cerrado.');
    if (fecha < this.propiedades.fechaDeInicio)
      throw new LoteInvalido('La fecha de cierre no puede ser anterior al inicio del lote.');
    if (historia.ultimaSalida !== null && fecha < historia.ultimaSalida)
      throw new LoteInvalido('La fecha de cierre no puede ser anterior a la última salida de un animal del lote.');
    this.propiedades = { ...this.propiedades, estado: 'cerrado', fechaDeCierre: fecha };
  }

  /** @throws CambioSinEfecto si ya estaba abierto. */
  reabrir(): void {
    if (this.propiedades.estado === 'abierto') throw new CambioSinEfecto('El lote ya está abierto.');
    this.propiedades = { ...this.propiedades, estado: 'abierto', fechaDeCierre: null };
  }

  /** @throws LoteCerrado si no recibe animales; EspecieDistintaDelLote si el animal es de otra especie. */
  exigirQueAdmita(especie: Especie): void {
    this.exigirAbierto();
    if (especie !== this.propiedades.especie)
      throw new EspecieDistintaDelLote('Un lote es de una sola especie: ese animal es de otra.');
  }

  /** @throws LoteCerrado si el lote está cerrado. */
  exigirAbierto(): void {
    if (this.propiedades.estado === 'cerrado') throw new LoteCerrado('El lote está cerrado: reábralo primero.');
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeLote> {
    return { ...this.propiedades };
  }
}
