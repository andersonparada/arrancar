import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { AplicacionConDescarga, AplicacionConRetiroDeHuevos, AplicacionSinDescarga } from './errores-de-sanidad.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';
import type { UnidadDeDosis } from './producto-sanitario.js';
import { exigirDatosDeLaAplicacion } from './reglas-de-la-aplicacion.js';

export const VIAS_DE_APLICACION = [
  'subcutanea',
  'intramuscular',
  'oral',
  'topica',
  'intramamaria',
  'agua_de_bebida',
  'aspersion',
  'ocular',
  'otra',
] as const;
export type ViaDeAplicacion = (typeof VIAS_DE_APLICACION)[number];

export const ESTADOS_DE_APLICACION = ['vigente', 'anulada'] as const;
export type EstadoDeAplicacion = (typeof ESTADOS_DE_APLICACION)[number];

export type AplicacionSanitariaId = Identificador<'AplicacionSanitaria'>;

/** Lo que dice quien aplica el producto; los retiros ya vienen calculados con los días resueltos (`retiro.ts`). */
export interface DatosDeAplicacion {
  fecha: string;
  productoId: string;
  motivo: string | null;
  dosis: string | null;
  unidadDeDosis: UnidadDeDosis | null;
  via: ViaDeAplicacion | null;
  aplicadoPor: string | null;
  retiroDeLecheHasta: string | null;
  retiroDeCarneHasta: string | null;
  /** Solo en aves: lo que dice la etiqueta. Nulo: no se preguntó; 0: la etiqueta no pide retiro. */
  diasDeRetiroDeHuevos: number | null;
  retiroDeHuevosHasta: string | null;
  jornadaId: string | null;
  /** El uuid que genera el cliente para que un reintento con mala señal no duplique la aplicación (§12.3). */
  claveDeCaptura: string | null;
}

/** Quién anula, cuándo y por qué. */
export interface AnulacionDeAplicacion {
  por: string | null;
  en: Date;
  motivo: string;
}

export interface PropiedadesDeAplicacion extends DatosDeAplicacion {
  id: AplicacionSanitariaId;
  empresaId: Identificador<'Empresa'>;
  /** Se aplica a un animal o a cabezas de un lote por cabezas, nunca a los dos. */
  animalId: string | null;
  loteId: string | null;
  cabezas: number | null;
  /** La salida de bodega que la descargó (GAN-10); nula mientras no descargó inventario. */
  documentoDeInventarioId: string | null;
  estado: EstadoDeAplicacion;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

/** A qué se le aplica: el id de un animal, o cabezas de un lote. */
export type DestinoDeAplicacion = string | { loteId: string; cabezas: number };

/** Las tres columnas que dicen a qué se aplicó. */
type DestinoPedido = Pick<PropiedadesDeAplicacion, 'animalId' | 'loteId' | 'cabezas'>;

const destinoDe = (destino: DestinoDeAplicacion) =>
  typeof destino === 'string'
    ? { animalId: destino, loteId: null, cabezas: null }
    : { animalId: null, loteId: destino.loteId, cabezas: destino.cabezas };

const MOTIVO_MINIMO = 5;
const MOTIVO_MAXIMO = 300;

/** Un producto aplicado a un animal o a cabezas de un lote, con su retiro. Sus reglas van aquí. */
export class AplicacionSanitaria extends Entidad<AplicacionSanitariaId> {
  private constructor(private propiedades: PropiedadesDeAplicacion) {
    super(propiedades.id);
  }

  /** @throws AplicacionInvalida si la dosis, su unidad o los textos no cumplen las reglas. */
  static registrar(
    empresaId: Identificador<'Empresa'>,
    destino: DestinoDeAplicacion,
    datos: DatosDeAplicacion,
  ): AplicacionSanitaria {
    exigirDatosDeLaAplicacion(datos);
    return new AplicacionSanitaria({
      ...datos,
      empresaId,
      ...destinoDe(destino),
      id: Identificador.nuevo(),
      documentoDeInventarioId: null,
      estado: 'vigente',
      anuladoEn: null,
      anuladoPor: null,
      motivoDeAnulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeAplicacion): AplicacionSanitaria {
    return new AplicacionSanitaria(propiedades);
  }

  /** Deja registrada la salida de bodega que descargó el producto aplicado (GAN-10). */
  descargar(documentoDeInventarioId: string): void {
    this.propiedades = { ...this.propiedades, documentoDeInventarioId };
  }

  /** Si descargó inventario: la anulan y no la eliminan. */
  get descargoInventario(): boolean {
    return this.propiedades.documentoDeInventarioId !== null;
  }

  /** Si apartó huevos: el balance necesita su rastro, así que se anula y no se elimina. */
  get dejaRetiroDeHuevos(): boolean {
    return this.propiedades.retiroDeHuevosHasta !== null;
  }

  /**
   * Anula una aplicación que descargó inventario o que dejó retiro de huevos.
   * @throws AplicacionSinDescarga si no es ninguna de las dos: esa se elimina.
   * @throws CambioSinEfecto si ya estaba anulada.
   * @throws MotivoMuyCorto si el motivo tiene menos de 5 caracteres o pasa de 300.
   */
  anular({ por, en, motivo }: AnulacionDeAplicacion): void {
    if (this.propiedades.estado === 'anulada') throw new CambioSinEfecto('La aplicación ya está anulada.');
    if (!this.descargoInventario && !this.dejaRetiroDeHuevos)
      throw new AplicacionSinDescarga('La aplicación no descargó inventario: elimínela en vez de anularla.');
    const limpio = motivo.trim();
    if (limpio.length < MOTIVO_MINIMO || limpio.length > MOTIVO_MAXIMO)
      throw new MotivoMuyCorto('El motivo lleva de 5 a 300 caracteres.');
    this.propiedades = {
      ...this.propiedades,
      estado: 'anulada',
      anuladoEn: en,
      anuladoPor: por,
      motivoDeAnulacion: limpio,
    };
  }

  /**
   * @throws AplicacionConDescarga si descargó inventario: esa se anula.
   * @throws AplicacionConRetiroDeHuevos si dejó retiro de huevos: esa también.
   */
  exigirQueSePuedaEliminar(): void {
    if (this.descargoInventario)
      throw new AplicacionConDescarga('La aplicación descargó inventario: anúlela en vez de eliminarla.');
    if (this.dejaRetiroDeHuevos)
      throw new AplicacionConRetiroDeHuevos('La aplicación dejó retiro de huevos: anúlela en vez de eliminarla.');
  }

  /** Si lo guardado dice lo mismo que lo pedido: es la comparación de un reintento con la misma clave. */
  coincideCon(pedido: DatosDeAplicacion & Partial<DestinoPedido>): boolean {
    const propias: Record<string, unknown> = { ...this.propiedades };
    const iguales = (campo: keyof DatosDeAplicacion) => propias[campo] === pedido[campo];
    const campos: (keyof DatosDeAplicacion)[] = [
      'fecha',
      'productoId',
      'motivo',
      'unidadDeDosis',
      'via',
      'aplicadoPor',
      'retiroDeLecheHasta',
      'retiroDeCarneHasta',
      'diasDeRetiroDeHuevos',
      'retiroDeHuevosHasta',
      'jornadaId',
    ];
    const mismaDosis =
      this.propiedades.dosis === pedido.dosis || Number(this.propiedades.dosis) === Number(pedido.dosis);
    const destino = ['animalId', 'loteId', 'cabezas'] as const;
    const mismoDestino = destino.every((campo) => this.propiedades[campo] === (pedido[campo] ?? null));
    return mismoDestino && mismaDosis && campos.every(iguales);
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeAplicacion> {
    return { ...this.propiedades };
  }
}
