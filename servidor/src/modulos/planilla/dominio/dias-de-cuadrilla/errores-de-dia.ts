import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Algo del día que impide guardarlo; el código dice qué y el mensaje lo entiende quien anota en el campo. */
export class DiaNoSePuedeGuardar extends ReglaDeNegocioInfringida {
  constructor(
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

export const diaInvalido = (mensaje: string) => new DiaNoSePuedeGuardar('dia_invalido', mensaje);

export const personaSinCondicion = (nombre: string, fecha: string) =>
  new DiaNoSePuedeGuardar('persona_sin_condicion', `${nombre} no estaba contratado el ${fecha}.`);

export const cuadrillaConJornada = () =>
  new DiaNoSePuedeGuardar(
    'cuadrilla_con_jornada',
    'Esa cuadrilla ya tiene gente anotada ese día en «Contratistas y gente sin nombre». Pida a la oficina que lo revise.',
  );

export interface AnotacionPrevia {
  /** Nulo si quien guarda no puede ver ese día: no se dice quién ni cuándo. */
  quien: string | null;
  hora: string | null;
}

export const diaYaAnotado = ({ quien, hora }: AnotacionPrevia) =>
  new DiaNoSePuedeGuardar(
    'dia_ya_anotado',
    quien && hora
      ? `Ese día ya lo anotó ${quien} a las ${hora}. Ábralo para corregirlo.`
      : 'Esa cuadrilla ya tiene anotado ese día. Pida ayuda a la oficina.',
  );

/** Nunca dice dónde está lo demás. */
export function personaConMasDeUnDia(nombre: string, yaTiene: number): DiaNoSePuedeGuardar {
  const lleva = yaTiene === 5000 ? 'medio día' : yaTiene >= 10_000 ? 'un día' : 'parte del día';
  const cabe = yaTiene >= 10_000 ? 'Ya no cabe más.' : 'Aquí solo cabe lo que falta.';
  return new DiaNoSePuedeGuardar(
    'persona_con_mas_de_un_dia',
    `${nombre} ya tiene ${lleva} anotado ese día. ${yaTiene === 5000 ? 'Aquí solo cabe otro medio.' : cabe}`,
  );
}
