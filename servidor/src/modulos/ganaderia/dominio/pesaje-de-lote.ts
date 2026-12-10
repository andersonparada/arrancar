import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { PesajeDeLoteInvalido } from './errores-de-pesajes.js';
import { exigirDatosDelPesajeDeLote } from './reglas-del-pesaje.js';

export type PesajeDeLoteId = Identificador<'PesajeDeLote'>;

/** Lo que dice quien pesa un lote: cuántas cabezas pasaron por la báscula (todas o una muestra) y cuánto pesaron juntas. */
export interface DatosDePesajeDeLote {
  fecha: string;
  cabezasPesadas: number;
  pesoTotalKg: string;
  observaciones: string | null;
}

export interface PropiedadesDePesajeDeLote extends DatosDePesajeDeLote {
  id: PesajeDeLoteId;
  empresaId: Identificador<'Empresa'>;
  loteId: string;
}

const LARGO_MAXIMO_DE_OBSERVACIONES = 300;

function revisar(datos: DatosDePesajeDeLote): DatosDePesajeDeLote {
  exigirDatosDelPesajeDeLote(datos);
  const observaciones = datos.observaciones?.trim() || null;
  if (observaciones !== null && observaciones.length > LARGO_MAXIMO_DE_OBSERVACIONES)
    throw new PesajeDeLoteInvalido('Las observaciones llevan hasta 300 caracteres.');
  return { ...datos, observaciones };
}

/** El peso de un grupo de cabezas de un lote en un día; el promedio sale de las pesadas (§22.4). */
export class PesajeDeLote extends Entidad<PesajeDeLoteId> {
  private constructor(private propiedades: PropiedadesDePesajeDeLote) {
    super(propiedades.id);
  }

  /** @throws PesajeDeLoteInvalido si las cabezas, el peso o las observaciones no cumplen las reglas. */
  static registrar(empresaId: Identificador<'Empresa'>, loteId: string, datos: DatosDePesajeDeLote): PesajeDeLote {
    return new PesajeDeLote({ ...revisar(datos), empresaId, loteId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDePesajeDeLote): PesajeDeLote {
    return new PesajeDeLote(propiedades);
  }

  /**
   * Corrige la fecha, las cabezas pesadas, el peso total o las observaciones.
   * @throws PesajeDeLoteInvalido si no cumple las reglas.
   * @throws CambioSinEfecto si todo queda igual.
   */
  corregir(cambios: DatosDePesajeDeLote): void {
    const nuevos = revisar(cambios);
    const { fecha, cabezasPesadas, pesoTotalKg, observaciones } = this.propiedades;
    const igual =
      fecha === nuevos.fecha &&
      cabezasPesadas === nuevos.cabezasPesadas &&
      Number(pesoTotalKg) === Number(nuevos.pesoTotalKg) &&
      observaciones === nuevos.observaciones;
    if (igual) throw new CambioSinEfecto('El pesaje del lote ya tiene esos datos.');
    this.propiedades = { ...this.propiedades, ...nuevos };
  }

  /** Copia de solo lectura de sus propiedades, para guardarlo. */
  instantanea(): Readonly<PropiedadesDePesajeDeLote> {
    return { ...this.propiedades };
  }
}
