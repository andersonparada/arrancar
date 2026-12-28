import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';
import type { Especie } from './especies.js';
import { exigirDatosDelParto, type TipoDeParto } from './reglas-del-parto.js';

export { TIPOS_DE_PARTO, type TipoDeParto } from './reglas-del-parto.js';

export const ESTADOS_DE_PARTO = ['vigente', 'anulado'] as const;
export type EstadoDeParto = (typeof ESTADOS_DE_PARTO)[number];

export type PartoId = Identificador<'Parto'>;

/** Lo que dice quien registra el parto. */
export interface DatosDeParto {
  fecha: string;
  tipo: TipoDeParto;
  criasVivas: number;
  criasMuertas: number;
  /** Se usa en cerdos; en bovinos queda en 0. */
  criasMomificadas: number;
  servicioId: string | null;
  /** El lote por cabezas que recibió la camada (cerdas); nulo si las crías son animales o no nació ninguna viva. */
  loteDeCriasId?: string | null;
  /** El uuid que genera el cliente para que un reintento con mala señal no duplique el parto (§12.3). */
  claveDeCaptura: string | null;
}

export interface PropiedadesDeParto extends DatosDeParto {
  id: PartoId;
  empresaId: Identificador<'Empresa'>;
  madreId: string;
  loteDeCriasId: string | null;
  estado: EstadoDeParto;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

/** Quién anuló, cuándo y por qué. */
export interface AnulacionDeParto {
  por: string;
  en: Date;
  motivo: string;
}

/** Lo que debe repetirse igual para que una solicitud sea el reintento del mismo parto. */
const CAMPOS_DEL_REINTENTO = [
  'madreId',
  'fecha',
  'tipo',
  'criasVivas',
  'criasMuertas',
  'criasMomificadas',
  'servicioId',
  'loteDeCriasId',
] as const;

const MOTIVO_MINIMO = 5;
const MOTIVO_MAXIMO = 300;

/** El parto de una hembra, con sus crías contadas. Sus reglas van aquí. */
export class Parto extends Entidad<PartoId> {
  private constructor(private propiedades: PropiedadesDeParto) {
    super(propiedades.id);
  }

  /**
   * @throws PartoInvalido si el tipo o los conteos no cumplen las reglas.
   * @throws CriasPorPartoFueraDeRango si las crías pasan del máximo de la especie.
   */
  static registrar(
    empresaId: Identificador<'Empresa'>,
    { madreId, especie, ...datos }: DatosDeParto & { madreId: string; especie: Especie },
  ): Parto {
    exigirDatosDelParto(datos, especie);
    const anulacion = { anuladoEn: null, anuladoPor: null, motivoDeAnulacion: null };
    const id = Identificador.nuevo<'Parto'>();
    const loteDeCriasId = datos.loteDeCriasId ?? null;
    return new Parto({ ...datos, ...anulacion, loteDeCriasId, empresaId, madreId, id, estado: 'vigente' });
  }

  static reconstruir(propiedades: PropiedadesDeParto): Parto {
    return new Parto(propiedades);
  }

  /**
   * @throws CambioSinEfecto si ya estaba anulado.
   * @throws MotivoMuyCorto si el motivo tiene menos de 5 caracteres o pasa de 300.
   */
  anular({ por, en, motivo }: AnulacionDeParto): void {
    if (this.propiedades.estado === 'anulado') throw new CambioSinEfecto('El parto ya está anulado.');
    const limpio = motivo.trim();
    if (limpio.length < MOTIVO_MINIMO || limpio.length > MOTIVO_MAXIMO)
      throw new MotivoMuyCorto(`El motivo lleva de ${MOTIVO_MINIMO} a ${MOTIVO_MAXIMO} caracteres.`);
    const anulacion = { anuladoEn: en, anuladoPor: por, motivoDeAnulacion: limpio };
    this.propiedades = { ...this.propiedades, estado: 'anulado', ...anulacion };
  }

  /** Si lo guardado dice lo mismo que lo pedido (con `criasPedidas` crías vivas): la comparación de un reintento. */
  coincideCon(pedido: DatosDeParto & { madreId: string }): boolean {
    const comparadas = { ...pedido, loteDeCriasId: pedido.loteDeCriasId ?? null };
    return CAMPOS_DEL_REINTENTO.every((campo) => this.propiedades[campo] === comparadas[campo]);
  }

  /** Copia de solo lectura de sus propiedades, para guardarlo. */
  instantanea(): Readonly<PropiedadesDeParto> {
    return { ...this.propiedades };
  }
}
