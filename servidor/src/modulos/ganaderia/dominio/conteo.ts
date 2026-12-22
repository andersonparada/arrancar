import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { AnulacionDeRegistro } from './anulacion-de-registro.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { ConteoCerrado, ConteoInvalido, ConteoSinCerrar } from './errores-de-conteos.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';

export const ESTADOS_DE_CONTEO = ['abierto', 'cerrado', 'anulado'] as const;
export type EstadoDeConteo = (typeof ESTADOS_DE_CONTEO)[number];

/** Por finca, las líneas no llevan potrero; por potrero, una línea sin potrero es el corte «Sin potrero». */
export const ALCANCES_DE_CONTEO = ['finca', 'potrero'] as const;
export type AlcanceDeConteo = (typeof ALCANCES_DE_CONTEO)[number];

/** El nombre del corte del ganado sin potrero en un conteo por potrero (fijo, sin configuración). */
export const NOMBRE_SIN_POTRERO = 'Sin potrero';

export type ConteoId = Identificador<'Conteo'>;

/** Lo que se escribe al abrir un conteo. */
export interface DatosDeConteo {
  localidadId: string;
  fecha: string;
  alcance: AlcanceDeConteo;
  responsable: string;
  /** La jornada de la Manga en que se cuenta, si la hay. */
  jornadaId: string | null;
  observaciones: string | null;
}

export interface PropiedadesDeConteo extends DatosDeConteo {
  id: ConteoId;
  empresaId: Identificador<'Empresa'>;
  estado: EstadoDeConteo;
  cerradoEn: Date | null;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

const MOTIVO_MINIMO = 5;
const MOTIVO_MAXIMO = 300;
const LARGO_DE_OBSERVACIONES = 500;

/**
 * Las cabezas contadas en una finca y una fecha (las líneas viven aparte, en el repositorio). Abierto se cuenta; al
 * cerrarlo se fija la foto del sistema y ya no se edita; abierto o cerrado se puede anular, con su rastro.
 */
export class Conteo extends Entidad<ConteoId> {
  private constructor(private propiedades: PropiedadesDeConteo) {
    super(propiedades.id);
  }

  /** @throws ConteoInvalido si el responsable no lleva de 1 a 120 caracteres o las observaciones pasan de 500. */
  static abrir(empresaId: Identificador<'Empresa'>, datos: DatosDeConteo): Conteo {
    const responsable = datos.responsable.trim();
    if (responsable.length === 0 || responsable.length > 120)
      throw new ConteoInvalido('El responsable lleva de 1 a 120 caracteres.');
    const observaciones = datos.observaciones?.trim() || null;
    if (observaciones !== null && observaciones.length > LARGO_DE_OBSERVACIONES)
      throw new ConteoInvalido('Las observaciones llevan hasta 500 caracteres.');
    return new Conteo({
      ...datos,
      responsable,
      observaciones,
      id: Identificador.nuevo(),
      empresaId,
      estado: 'abierto',
      cerradoEn: null,
      anuladoEn: null,
      anuladoPor: null,
      motivoDeAnulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeConteo): Conteo {
    return new Conteo(propiedades);
  }

  /** @throws ConteoCerrado si ya está cerrado o anulado. */
  exigirAbierto(): void {
    const { estado } = this.propiedades;
    if (estado !== 'abierto') throw new ConteoCerrado(`El conteo está ${estado}: ya no se cambia.`);
  }

  /** @throws ConteoSinCerrar si todavía está abierto o ya se anuló. */
  exigirCerrado(): void {
    if (this.propiedades.estado !== 'cerrado') throw new ConteoSinCerrar('El conteo debe estar cerrado.');
  }

  /** Cambia cómo se cuenta (por finca o por potrero). @throws ConteoCerrado si ya no está abierto. */
  contarPor(alcance: AlcanceDeConteo): void {
    this.exigirAbierto();
    this.propiedades = { ...this.propiedades, alcance };
  }

  /** @throws ConteoCerrado si ya no está abierto. */
  cerrar(en: Date): void {
    this.exigirAbierto();
    this.propiedades = { ...this.propiedades, estado: 'cerrado', cerradoEn: en };
  }

  /**
   * @throws CambioSinEfecto si ya estaba anulado.
   * @throws MotivoMuyCorto si el motivo lleva menos de 5 caracteres o más de 300.
   */
  anular({ por, en, motivo }: AnulacionDeRegistro): void {
    if (this.propiedades.estado === 'anulado') throw new CambioSinEfecto('El conteo ya está anulado.');
    const limpio = motivo.trim();
    if (limpio.length < MOTIVO_MINIMO || limpio.length > MOTIVO_MAXIMO)
      throw new MotivoMuyCorto('El motivo lleva de 5 a 300 caracteres.');
    this.propiedades = {
      ...this.propiedades,
      estado: 'anulado',
      anuladoEn: en,
      anuladoPor: por,
      motivoDeAnulacion: limpio,
    };
  }

  /** Copia de solo lectura de sus propiedades, para guardarlo. */
  instantanea(): Readonly<PropiedadesDeConteo> {
    return { ...this.propiedades };
  }
}
