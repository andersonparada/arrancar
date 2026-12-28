import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { diasEntre } from './edad.js';
import { MismoCelo, ServicioInvalido } from './errores-de-reproduccion.js';

export const TIPOS_DE_SERVICIO = ['monta_natural', 'inseminacion', 'transferencia'] as const;
export type TipoDeServicio = (typeof TIPOS_DE_SERVICIO)[number];

export type ServicioId = Identificador<'Servicio'>;

const LARGO_MAXIMO = 120;

/** Dos montas o dosis con estos días o menos de diferencia suelen ser del mismo celo. */
export const DIAS_DE_UN_CELO = 5;

/**
 * En las cerdas dos o tres dosis del mismo celo son un solo servicio: se pregunta antes de anotar otro.
 * @throws MismoCelo si ya hay un servicio a `DIAS_DE_UN_CELO` días o menos.
 */
export function exigirOtroCelo(servicios: readonly string[], fecha: string): void {
  const cercano = servicios.find((previa) => Math.abs(diasEntre(previa, fecha)) <= DIAS_DE_UN_CELO);
  if (cercano)
    throw new MismoCelo(
      `Ya tiene un servicio el ${cercano}. Si es el mismo celo no anote otro; si es otro celo, confírmelo.`,
    );
}

/** Lo que dice quien registra el servicio. */
export interface DatosDeServicio {
  fecha: string;
  tipo: TipoDeServicio;
  /** El toro propio. Sin toro (los dos nulos) es la monta en potrero con varios toros. */
  toroId: string | null;
  /** El toro ajeno o la pajilla de semen, como texto. */
  toroExterno: string | null;
  responsable: string | null;
  jornadaId: string | null;
  /** El uuid que genera el cliente para que un reintento con mala señal no duplique el servicio (§12.3). */
  claveDeCaptura: string | null;
}

export interface PropiedadesDeServicio extends DatosDeServicio {
  id: ServicioId;
  empresaId: Identificador<'Empresa'>;
  hembraId: string;
}

const limpio = (texto: string | null): string | null => texto?.trim() || null;

function exigirTexto(texto: string | null, campo: string): void {
  if ((texto?.length ?? 0) > LARGO_MAXIMO)
    throw new ServicioInvalido(`${campo} lleva hasta ${LARGO_MAXIMO} caracteres.`);
}

/** El servicio de una hembra: monta, inseminación o transferencia. Sus reglas van aquí. */
export class Servicio extends Entidad<ServicioId> {
  private constructor(private readonly propiedades: PropiedadesDeServicio) {
    super(propiedades.id);
  }

  /** @throws ServicioInvalido si el tipo no existe, van el toro propio y el ajeno juntos o un texto pasa de 120 letras. */
  static registrar(empresaId: Identificador<'Empresa'>, hembraId: string, datos: DatosDeServicio): Servicio {
    const toroExterno = limpio(datos.toroExterno);
    const responsable = limpio(datos.responsable);
    if (!TIPOS_DE_SERVICIO.includes(datos.tipo)) throw new ServicioInvalido('El tipo de servicio no existe.');
    if (datos.toroId !== null && toroExterno !== null)
      throw new ServicioInvalido('Elija el toro de la empresa o escriba el ajeno, no los dos.');
    exigirTexto(toroExterno, 'El toro ajeno');
    exigirTexto(responsable, 'El responsable');
    const id = Identificador.nuevo<'Servicio'>();
    return new Servicio({ ...datos, toroExterno, responsable, id, empresaId, hembraId });
  }

  static reconstruir(propiedades: PropiedadesDeServicio): Servicio {
    return new Servicio(propiedades);
  }

  /** Si lo guardado dice lo mismo que lo pedido: es la comparación de un reintento con la misma clave. */
  coincideCon(pedido: DatosDeServicio & { hembraId: string }): boolean {
    const { hembraId, fecha, tipo, toroId, jornadaId } = this.propiedades;
    const toroExterno = limpio(pedido.toroExterno);
    return (
      hembraId === pedido.hembraId &&
      fecha === pedido.fecha &&
      tipo === pedido.tipo &&
      toroId === pedido.toroId &&
      this.propiedades.toroExterno === toroExterno &&
      jornadaId === pedido.jornadaId
    );
  }

  /** Copia de solo lectura de sus propiedades, para guardarlo. */
  instantanea(): Readonly<PropiedadesDeServicio> {
    return { ...this.propiedades };
  }
}
