import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { type Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';
import { exigirDatosDelSuministro } from './reglas-del-suministro.js';

export const ESTADOS_DE_SUMINISTRO = ['vigente', 'anulado'] as const;
export type EstadoDeSuministro = (typeof ESTADOS_DE_SUMINISTRO)[number];

export type SuministroId = Identificador<'Suministro'>;

/** Lo que dice quien da alimento a un lote: qué artículo, cuánto y de qué bodega salió. */
export interface DatosDeSuministro {
  fecha: string;
  articuloId: string;
  bodegaId: string;
  /** En la unidad base del artículo. */
  cantidad: string;
  /** Lo que pesa lo suministrado (un saco de 46 kg): base de la conversión alimenticia de la fase 2. */
  kilos: string | null;
  observaciones: string | null;
}

export interface PropiedadesDeSuministro extends DatosDeSuministro {
  id: SuministroId;
  empresaId: Identificador<'Empresa'>;
  loteId: string;
  /** La salida de bodega que lo descargó. */
  documentoDeInventarioId: string;
  estado: EstadoDeSuministro;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

/** Quién anula, cuándo y por qué. */
export interface AnulacionDeSuministro {
  por: string | null;
  en: Date;
  motivo: string;
}

const MOTIVO_MINIMO = 5;
const MOTIVO_MAXIMO = 300;

/** Alimento que sale de una bodega hacia un lote. Siempre descarga inventario: se anula, no se elimina. */
export class Suministro extends Entidad<SuministroId> {
  private constructor(private propiedades: PropiedadesDeSuministro) {
    super(propiedades.id);
  }

  /**
   * `id` se genera antes para que sea la referencia de la salida de bodega que ya lo descargó.
   * @throws SuministroInvalido si la cantidad, los kilos o las observaciones no cumplen las reglas.
   */
  static registrar(
    empresaId: Identificador<'Empresa'>,
    loteId: string,
    datos: DatosDeSuministro & { id: SuministroId; documentoDeInventarioId: string },
  ): Suministro {
    exigirDatosDelSuministro(datos);
    const observaciones = datos.observaciones?.trim() || null;
    const base = { estado: 'vigente', anuladoEn: null, anuladoPor: null, motivoDeAnulacion: null } as const;
    return new Suministro({ ...datos, observaciones, empresaId, loteId, ...base });
  }

  static reconstruir(propiedades: PropiedadesDeSuministro): Suministro {
    return new Suministro(propiedades);
  }

  /**
   * @throws CambioSinEfecto si ya estaba anulado.
   * @throws MotivoMuyCorto si el motivo tiene menos de 5 caracteres o pasa de 300.
   */
  anular({ por, en, motivo }: AnulacionDeSuministro): void {
    if (this.propiedades.estado === 'anulado') throw new CambioSinEfecto('El suministro ya está anulado.');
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
  instantanea(): Readonly<PropiedadesDeSuministro> {
    return { ...this.propiedades };
  }
}
