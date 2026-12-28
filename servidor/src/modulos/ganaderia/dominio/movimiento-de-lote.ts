import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { anulado, type AnulacionDeRegistro, type MarcasDeAnulacion } from './anulacion-de-registro.js';
import { MovimientoInvalido } from './errores-de-movimientos.js';

/** Las entradas que se anotan a mano (las demás salen de un documento o de pasar cabezas). */
export const ENTRADAS_A_MANO = ['alta_inicial', 'nacimiento', 'recibido_de_tercero', 'otra_alta'] as const;
export type EntradaAMano = (typeof ENTRADAS_A_MANO)[number];

export const TIPOS_DE_ENTRADA = [...ENTRADAS_A_MANO, 'compra', 'paso_entrada', 'traslado_entrada'] as const;
export const TIPOS_DE_SALIDA_DE_LOTE = ['muerte', 'descarte', 'baja', 'paso_salida', 'traslado_salida'] as const;
export const TIPOS_DE_MOVIMIENTO = [...TIPOS_DE_ENTRADA, ...TIPOS_DE_SALIDA_DE_LOTE] as const;
export type TipoDeMovimiento = (typeof TIPOS_DE_MOVIMIENTO)[number];

export const esEntrada = (tipo: TipoDeMovimiento): boolean => (TIPOS_DE_ENTRADA as readonly string[]).includes(tipo);

/** El máximo de cabezas de un movimiento. */
export const MAXIMO_DE_CABEZAS = 1_000_000;

/** A qué documento o captura pertenece el movimiento, y lo que se hereda al pasar cabezas. */
export interface EnlacesDeMovimiento {
  compraId: string | null;
  bajaId: string | null;
  trasladoId: string | null;
  partoId: string | null;
  conteoId: string | null;
  /** Une la salida y la entrada de un paso o de un traslado. */
  parId: string | null;
  retiroDeCarneHasta: string | null;
  retiroProductoId: string | null;
  /** El de huevos que traen las aves pasadas desde otro lote. */
  retiroDeHuevosHasta: string | null;
  retiroDeHuevosProductoId: string | null;
  claveDeCaptura: string | null;
  /** Una captura puede dejar dos filas (muertes y descartes, salida y entrada). */
  renglon: number;
}

export interface DatosDeMovimiento {
  loteId: string;
  /** La finca del lote ese día. */
  localidadId: string;
  fecha: string;
  tipo: TipoDeMovimiento;
  categoria: string;
  cabezas: number;
  pesoTotalKg: string | null;
  detalle: string | null;
}

export type NuevoMovimiento = DatosDeMovimiento & Partial<EnlacesDeMovimiento>;

export interface PropiedadesDeMovimiento extends DatosDeMovimiento, EnlacesDeMovimiento, MarcasDeAnulacion {
  id: Identificador<'MovimientoDeLote'>;
  empresaId: Identificador<'Empresa'>;
}

const SIN_ENLACES: EnlacesDeMovimiento = {
  compraId: null,
  bajaId: null,
  trasladoId: null,
  partoId: null,
  conteoId: null,
  parId: null,
  retiroDeCarneHasta: null,
  retiroProductoId: null,
  retiroDeHuevosHasta: null,
  retiroDeHuevosProductoId: null,
  claveDeCaptura: null,
  renglon: 1,
};

function exigirCantidades({ cabezas, pesoTotalKg }: DatosDeMovimiento): void {
  if (!Number.isInteger(cabezas) || cabezas < 1 || cabezas > MAXIMO_DE_CABEZAS)
    throw new MovimientoInvalido('Las cabezas van de 1 a 1,000,000, sin decimales.');
  if (pesoTotalKg !== null && !(Number(pesoTotalKg) > 0))
    throw new MovimientoInvalido('El peso total debe ser mayor que cero.');
}

function exigirDatosDeMovimiento(datos: DatosDeMovimiento): void {
  exigirCantidades(datos);
  const { detalle, tipo } = datos;
  if (detalle !== null && (detalle.length < 1 || detalle.length > 300))
    throw new MovimientoInvalido('El detalle lleva de 1 a 300 caracteres.');
  if (tipo === 'otra_alta' && detalle === null) throw new MovimientoInvalido('Diga de dónde salen esas cabezas.');
}

/** Una línea del libro de cabezas de un lote: del libro se calcula el saldo, no se guarda una copia. */
export class MovimientoDeLote extends Entidad<Identificador<'MovimientoDeLote'>> {
  private constructor(private propiedades: PropiedadesDeMovimiento) {
    super(propiedades.id);
  }

  /** @throws MovimientoInvalido si las cabezas, el peso o el detalle no cumplen. */
  static registrar(empresaId: Identificador<'Empresa'>, datos: NuevoMovimiento): MovimientoDeLote {
    exigirDatosDeMovimiento(datos);
    const marcas = { estado: 'vigente', anuladoEn: null, anuladoPor: null, motivoDeAnulacion: null } as const;
    return new MovimientoDeLote({ ...SIN_ENLACES, ...datos, ...marcas, empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeMovimiento): MovimientoDeLote {
    return new MovimientoDeLote(propiedades);
  }

  /** @throws CambioSinEfecto si ya estaba anulado; MotivoMuyCorto si el motivo no sirve. */
  anular(anulacion: AnulacionDeRegistro): void {
    this.propiedades = anulado(this.propiedades, anulacion, 'La anotación');
  }

  instantanea(): Readonly<PropiedadesDeMovimiento> {
    return { ...this.propiedades };
  }
}
