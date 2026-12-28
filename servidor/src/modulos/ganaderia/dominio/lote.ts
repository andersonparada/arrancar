import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { EspecieDistintaDelLote, LoteCerrado, LoteInvalido, type HistoriaDelLote } from './errores-de-lotes.js';
import { LoteDeOtroManejo } from './errores-de-movimientos.js';
import type { Especie } from './especies.js';
import type { EstadoDeLote, FinalidadDeLote } from './finalidades-de-lote.js';
import { cambiaDeManejo, manejoValido, POR_ANIMAL, type DatosDeManejo } from './manejo-de-lote.js';
import { datosDeLoteValidos, exigirFinalidadDeLaEspecie, exigirInicioConLaHistoria } from './reglas-del-lote.js';

export type LoteId = Identificador<'Lote'>;

/** Lo que se corrige de un lote mientras vive: ni la finca ni la especie cambian (la finca solo con un traslado). */
export interface DatosEditablesDeLote extends Partial<DatosDeManejo> {
  codigo: string;
  nombre: string;
  finalidad: FinalidadDeLote;
  fechaDeInicio: string;
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
  fechaObjetivo: string | null;
  observaciones: string | null;
  /** La instalación de su finca donde está; sin ella, el lote no dice dónde. */
  instalacionId?: string | null;
}

/** Lo que se escribe al crear un lote. */
export interface DatosDeLote extends DatosEditablesDeLote {
  especie: Especie;
  localidadId: string;
}

export interface PropiedadesDeLote extends Omit<DatosDeLote, keyof DatosDeManejo | 'instalacionId'>, DatosDeManejo {
  instalacionId: string | null;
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
    exigirFinalidadDeLaEspecie(datos.especie, datos.finalidad);
    return new Lote({
      ...datos,
      ...datosDeLoteValidos(datos),
      ...manejoValido(datos.especie, { ...POR_ANIMAL, ...datos }),
      instalacionId: datos.instalacionId ?? null,
      empresaId,
      id: Identificador.nuevo(),
      estado: 'abierto',
      fechaDeCierre: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeLote): Lote {
    return new Lote(propiedades);
  }

  /**
   * @throws LoteCerrado si está cerrado; LoteInvalido si un dato no cumple, el inicio deja afuera su historia o se
   *   cambia el manejo o la propiedad de un lote que ya tuvo cabezas.
   */
  cambiarDatos(datos: DatosEditablesDeLote, historia: HistoriaDelLote): void {
    this.exigirAbierto();
    exigirInicioConLaHistoria(datos.fechaDeInicio, historia);
    if (datos.finalidad !== this.propiedades.finalidad)
      exigirFinalidadDeLaEspecie(this.propiedades.especie, datos.finalidad);
    const manejo = manejoValido(this.propiedades.especie, { ...this.propiedades, ...datos });
    if (historia.conHistoria && cambiaDeManejo(this.propiedades, manejo))
      throw new LoteInvalido('El lote ya tuvo cabezas: no se cambia cómo se lleva ni de quién son.');
    const { instalacionId = this.propiedades.instalacionId } = datos;
    this.propiedades = { ...this.propiedades, ...datos, ...datosDeLoteValidos(datos), ...manejo, instalacionId };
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

  /** El lote entero se va (o regresa) a otra finca: lo decide un traslado. La instalación se queda en la otra. */
  cambiarDeFinca(localidadId: string): void {
    this.propiedades = { ...this.propiedades, localidadId, instalacionId: null };
  }

  /** @throws CambioSinEfecto si ya estaba abierto. */
  reabrir(): void {
    if (this.propiedades.estado === 'abierto') throw new CambioSinEfecto('El lote ya está abierto.');
    this.propiedades = { ...this.propiedades, estado: 'abierto', fechaDeCierre: null };
  }

  /**
   * @throws LoteCerrado si no recibe animales; EspecieDistintaDelLote si el animal es de otra especie;
   *   LoteDeOtroManejo si el lote se lleva por cabezas.
   */
  exigirQueAdmita(especie: Especie): void {
    this.exigirAbierto();
    if (this.propiedades.manejo === 'por_cabezas')
      throw new LoteDeOtroManejo('Ese lote se lleva por cabezas: no recibe animales con arete.');
    if (especie !== this.propiedades.especie)
      throw new EspecieDistintaDelLote('Un lote es de una sola especie: ese animal es de otra.');
  }

  /** @throws LoteDeOtroManejo si el lote se lleva por animal. */
  exigirPorCabezas(): void {
    if (this.propiedades.manejo !== 'por_cabezas')
      throw new LoteDeOtroManejo('Ese lote se lleva animal por animal: no admite cabezas sueltas.');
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
