import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { anulado, type AnulacionDeRegistro, type MarcasDeAnulacion } from './anulacion-de-registro.js';
import { exigirDatosDeBaja } from './reglas-de-la-baja.js';
import type { CausaDeBaja, TipoDeBaja } from './tipos-de-salida.js';

export type BajaId = Identificador<'Baja'>;

/**
 * Lo que dice quien da de baja. En la fase 1 la baja es de un animal (`animalId`); la de N cabezas de un lote
 * (`loteId`, `cabezas` y `categoria`) queda preparada en la tabla para la fase 2 (`diseno-ganaderia.md` §22.4).
 */
export interface DatosDeBaja {
  animalId: string | null;
  loteId: string | null;
  cabezas: number;
  categoria: string | null;
  fecha: string;
  tipo: TipoDeBaja;
  ventaId: string | null;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  pesoKg: string | null;
  observaciones: string | null;
}

export interface PropiedadesDeBaja extends DatosDeBaja, MarcasDeAnulacion {
  id: BajaId;
  empresaId: Identificador<'Empresa'>;
  /** Solo la marca el caso de uso cuando alguien con permiso fuerza el retiro de carne (con su auditoría). */
  retiroForzado: boolean;
}

/** La salida de un animal del hato. Sus reglas van aquí. */
export class Baja extends Entidad<BajaId> {
  private constructor(private propiedades: PropiedadesDeBaja) {
    super(propiedades.id);
  }

  /** @throws BajaInvalida o MuerteSinCausa si los datos no cumplen las reglas del tipo de baja. */
  static registrar(empresaId: Identificador<'Empresa'>, datos: DatosDeBaja, retiroForzado: boolean): Baja {
    exigirDatosDeBaja(datos);
    const marcas = { estado: 'vigente', anuladoEn: null, anuladoPor: null, motivoDeAnulacion: null } as const;
    return new Baja({ ...datos, ...marcas, retiroForzado, empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeBaja): Baja {
    return new Baja(propiedades);
  }

  /** @throws CambioSinEfecto si ya estaba anulada; MotivoMuyCorto si el motivo no sirve. */
  anular(anulacion: AnulacionDeRegistro): void {
    this.propiedades = anulado(this.propiedades, anulacion, 'La baja');
  }

  instantanea(): Readonly<PropiedadesDeBaja> {
    return { ...this.propiedades };
  }
}
