import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';
import { exigirDatosDelTraslado } from './reglas-del-traslado.js';

export const CLASES_DE_TRASLADO = ['interno', 'entre_fincas'] as const;
export type ClaseDeTraslado = (typeof CLASES_DE_TRASLADO)[number];

export const ESTADOS_DE_TRASLADO = ['vigente', 'anulado'] as const;
export type EstadoDeTraslado = (typeof ESTADOS_DE_TRASLADO)[number];

export type TrasladoId = Identificador<'Traslado'>;

/** Lo que dice quien traslada: a dónde, con qué papeles y cuántas cabezas. */
export interface DatosDeTraslado {
  fecha: string;
  localidadDeOrigenId: string;
  localidadDeDestinoId: string;
  parcelaDeDestinoId: string | null;
  loteId: string | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  transportista: string | null;
  placa: string | null;
  cabezas: number;
  observaciones: string | null;
}

export interface PropiedadesDeTraslado extends DatosDeTraslado {
  id: TrasladoId;
  empresaId: Identificador<'Empresa'>;
  numero: number;
  anioDeNumero: number;
  clase: ClaseDeTraslado;
  estado: EstadoDeTraslado;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

/** Quién anuló, cuándo y por qué. */
export interface AnulacionDeTraslado {
  por: string;
  en: Date;
  motivo: string;
}

/** Interno si el origen y el destino son la misma finca; si no, entre fincas. */
export const claseDeTraslado = (origenId: string, destinoId: string): ClaseDeTraslado =>
  origenId === destinoId ? 'interno' : 'entre_fincas';

const MOTIVO_MINIMO = 5;

/** Movimiento de uno o varios animales de finca o de potrero. Sus reglas van aquí. */
export class Traslado extends Entidad<TrasladoId> {
  private constructor(private propiedades: PropiedadesDeTraslado) {
    super(propiedades.id);
  }

  /** @throws TrasladoInvalido si la guía, el transportista o las cabezas no cumplen las reglas. */
  static registrar(
    empresaId: Identificador<'Empresa'>,
    datos: DatosDeTraslado & { numero: number; anioDeNumero: number },
  ): Traslado {
    const clase = claseDeTraslado(datos.localidadDeOrigenId, datos.localidadDeDestinoId);
    exigirDatosDelTraslado(datos, clase);
    return new Traslado({
      ...datos,
      empresaId,
      id: Identificador.nuevo(),
      clase,
      estado: 'vigente',
      anuladoEn: null,
      anuladoPor: null,
      motivoDeAnulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeTraslado): Traslado {
    return new Traslado(propiedades);
  }

  /**
   * @throws CambioSinEfecto si ya estaba anulado.
   * @throws MotivoMuyCorto si el motivo tiene menos de 5 caracteres o pasa de 300.
   */
  anular({ por, en, motivo }: AnulacionDeTraslado): void {
    if (this.propiedades.estado === 'anulado') throw new CambioSinEfecto('El traslado ya está anulado.');
    const limpio = motivo.trim();
    if (limpio.length < MOTIVO_MINIMO || limpio.length > 300)
      throw new MotivoMuyCorto('El motivo lleva de 5 a 300 caracteres.');
    const anulacion = { anuladoEn: en, anuladoPor: por, motivoDeAnulacion: limpio };
    this.propiedades = { ...this.propiedades, estado: 'anulado', ...anulacion };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeTraslado> {
    return { ...this.propiedades };
  }
}
