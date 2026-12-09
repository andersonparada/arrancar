import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { exigirDatosDelPesaje } from './reglas-del-pesaje.js';

export const METODOS_DE_PESAJE = ['bascula', 'cinta', 'estimado'] as const;
export type MetodoDePesaje = (typeof METODOS_DE_PESAJE)[number];

export type PesajeId = Identificador<'Pesaje'>;

/** Lo que se corrige de un pesaje ya guardado: el animal y la jornada no cambian. */
export interface DatosEditablesDePesaje {
  fecha: string;
  pesoKg: string;
  metodo: MetodoDePesaje;
  condicionCorporal: string | null;
}

/** Lo que dice quien pesa. */
export interface DatosDePesaje extends DatosEditablesDePesaje {
  jornadaId: string | null;
  /** El uuid que genera el cliente para que un reintento con mala señal no duplique el pesaje (§12.3). */
  claveDeCaptura: string | null;
  esAlDestete?: boolean;
}

export interface PropiedadesDePesaje extends DatosEditablesDePesaje {
  id: PesajeId;
  empresaId: Identificador<'Empresa'>;
  animalId: string;
  jornadaId: string | null;
  claveDeCaptura: string | null;
  esAlDestete: boolean;
}

const mismoNumero = (a: string | null, b: string | null): boolean =>
  a === b || (a !== null && b !== null && Number(a) === Number(b));

/** El peso de un animal en un día. Sus reglas van aquí. */
export class Pesaje extends Entidad<PesajeId> {
  private constructor(private propiedades: PropiedadesDePesaje) {
    super(propiedades.id);
  }

  /** @throws PesajeInvalido si el peso o la condición corporal no cumplen las reglas. */
  static registrar(empresaId: Identificador<'Empresa'>, animalId: string, datos: DatosDePesaje): Pesaje {
    exigirDatosDelPesaje(datos);
    const esAlDestete = datos.esAlDestete ?? false;
    return new Pesaje({ ...datos, esAlDestete, empresaId, animalId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDePesaje): Pesaje {
    return new Pesaje(propiedades);
  }

  /**
   * Corrige la fecha, el peso, el método o la condición corporal.
   * @throws PesajeInvalido si no cumple las reglas.
   * @throws CambioSinEfecto si todo queda igual.
   */
  corregir(cambios: DatosEditablesDePesaje): void {
    exigirDatosDelPesaje(cambios);
    if (!this.difiereDe(cambios)) throw new CambioSinEfecto('El pesaje ya tiene esos datos.');
    this.propiedades = { ...this.propiedades, ...cambios };
  }

  /** Si lo guardado dice lo mismo que lo pedido: es la comparación de un reintento con la misma clave. */
  coincideCon(pedido: DatosDePesaje & { animalId: string }): boolean {
    const { animalId, jornadaId, esAlDestete } = this.propiedades;
    return (
      animalId === pedido.animalId &&
      jornadaId === pedido.jornadaId &&
      esAlDestete === (pedido.esAlDestete ?? false) &&
      !this.difiereDe(pedido)
    );
  }

  /** Copia de solo lectura de sus propiedades, para guardarlo. */
  instantanea(): Readonly<PropiedadesDePesaje> {
    return { ...this.propiedades };
  }

  private difiereDe(otros: DatosEditablesDePesaje): boolean {
    const { fecha, pesoKg, metodo, condicionCorporal } = this.propiedades;
    return (
      fecha !== otros.fecha ||
      !mismoNumero(pesoKg, otros.pesoKg) ||
      metodo !== otros.metodo ||
      !mismoNumero(condicionCorporal, otros.condicionCorporal)
    );
  }
}
