import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import type { Especie } from './especies.js';
import { revisarDatosDelOrdeno } from './reglas-del-ordeno.js';

export const TURNOS_DE_ORDENO = ['manana', 'tarde', 'unico'] as const;
export type TurnoDeOrdeno = (typeof TURNOS_DE_ORDENO)[number];

export type OrdenoId = Identificador<'Ordeno'>;

/** Litros que se lleva un comprador; `comprador` es el nombre como estaba al entregar (copia del tercero o texto libre). */
export interface EntregaDeLeche {
  compradorId: string | null;
  comprador: string;
  litros: string;
  referencia: string | null;
}

/**
 * La leche del día y turno de una finca: litros totales y a dónde fueron (`diseno-ganaderia.md` §3.8). Los litros viajan
 * como texto con dos decimales; la merma es lo que falta para que los destinos sumen el total.
 */
export interface DatosDeOrdeno {
  fecha: string;
  especie: Especie;
  turno: TurnoDeOrdeno;
  hembrasOrdenadas: number | null;
  litrosTotales: string;
  litrosEntregados: string;
  litrosATerneros: string;
  litrosConsumoInterno: string;
  litrosDescartados: string;
  litrosMerma: string;
  observaciones: string | null;
  entregas: EntregaDeLeche[];
}

export interface PropiedadesDeOrdeno extends DatosDeOrdeno {
  id: OrdenoId;
  empresaId: Identificador<'Empresa'>;
  localidadId: string;
  /** Clave del cliente que hace idempotente el reintento con mala señal (`diseno-ganaderia.md` §12.3). */
  claveDeCaptura: string | null;
}

/** Los datos para registrar: los del ordeño y, si el cliente la manda, su clave de captura. */
export type DatosParaRegistrarOrdeno = DatosDeOrdeno & { claveDeCaptura?: string | null };

/** El mismo texto para dos datos iguales aunque sus claves lleguen en otro orden. */
const canonico = (valor: unknown): string =>
  JSON.stringify(valor, (_clave, interno: unknown) =>
    interno && typeof interno === 'object' && !Array.isArray(interno)
      ? Object.fromEntries(Object.entries(interno).sort(([a], [b]) => a.localeCompare(b)))
      : interno,
  );

/** El ordeño de una finca, con sus destinos y las entregas por comprador. Sus reglas van aquí. */
export class Ordeno extends Entidad<OrdenoId> {
  private constructor(private propiedades: PropiedadesDeOrdeno) {
    super(propiedades.id);
  }

  /**
   * @throws LecheInvalida, EspecieNoOrdena, DestinosDeLecheNoCuadran o EntregasNoCuadran si no cumple las reglas.
   */
  static registrar(empresaId: Identificador<'Empresa'>, localidadId: string, datos: DatosParaRegistrarOrdeno): Ordeno {
    const { claveDeCaptura = null, ...propios } = datos;
    const revisados = revisarDatosDelOrdeno(propios);
    return new Ordeno({ ...revisados, empresaId, localidadId, claveDeCaptura, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeOrdeno): Ordeno {
    return new Ordeno(propiedades);
  }

  /**
   * Corrige cualquier dato del ordeño menos su finca.
   * @throws LecheInvalida, EspecieNoOrdena, DestinosDeLecheNoCuadran o EntregasNoCuadran si no cumple las reglas.
   * @throws CambioSinEfecto si todo queda igual.
   */
  corregir(cambios: DatosDeOrdeno): void {
    const nuevos = revisarDatosDelOrdeno(cambios);
    const { id, empresaId, localidadId, claveDeCaptura, ...actuales } = this.propiedades;
    if (canonico(actuales) === canonico(nuevos)) throw new CambioSinEfecto('El ordeño ya tiene esos datos.');
    this.propiedades = { id, empresaId, localidadId, claveDeCaptura, ...nuevos };
  }

  /** Si lo guardado dice lo mismo que lo pedido: es la comparación de un reintento con la misma clave. */
  coincideCon(pedido: Ordeno): boolean {
    const { id, ...propias } = this.propiedades;
    const { id: _idPedido, ...ajenas } = pedido.propiedades;
    return canonico(propias) === canonico(ajenas);
  }

  /** Copia de solo lectura de sus propiedades, para guardarlo. */
  instantanea(): Readonly<PropiedadesDeOrdeno> {
    return { ...this.propiedades, entregas: this.propiedades.entregas.map((entrega) => ({ ...entrega })) };
  }
}
