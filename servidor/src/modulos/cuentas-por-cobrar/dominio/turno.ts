import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { TurnoInvalido, TurnoNoAbierto, TurnoNoEstaCerrado } from './errores-de-turnos.js';

export type TurnoId = Identificador<'Turno'>;

/** Hasta lo que cabe en `numeric(14,2)`, en centavos. */
const FONDO_MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

/** Lo necesario para abrir un turno. */
export interface DatosParaAbrirTurno {
  empresaId: Identificador<'Empresa'>;
  cajaId: string;
  responsableId: string;
  /** El efectivo con que arranca la caja, como texto con decimales. */
  fondoInicial: string;
  numero: number;
  anioDeNumero: number;
  /** El día de la operación en la zona de la empresa (`AAAA-MM-DD`). */
  fechaDeOperacion: string;
}

export interface PropiedadesDeTurno {
  id: TurnoId;
  empresaId: Identificador<'Empresa'>;
  cajaId: string;
  responsableId: string;
  fondoInicialEnCentavos: number;
  numero: number;
  anioDeNumero: number;
  fechaDeOperacion: string;
  estado: 'abierto' | 'cerrado';
}

/** El fondo es dinero que se cuenta con la caja: cero o más, con a lo sumo dos decimales. */
function fondoEnCentavos(texto: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(texto.trim())) throw new TurnoInvalido('El fondo inicial es un monto de cero o más.');
  const centavos = aCentavos(texto);
  if (centavos > FONDO_MAXIMO_EN_CENTAVOS) throw new TurnoInvalido('El fondo inicial es demasiado grande.');
  return centavos;
}

/** Un turno de caja: de que alguien abre hasta que cierra con su arqueo, y se reabre si hace falta. */
export class Turno extends Entidad<TurnoId> {
  private constructor(private propiedades: PropiedadesDeTurno) {
    super(propiedades.id);
  }

  /** @throws TurnoInvalido si el fondo no es un monto válido. */
  static abrir({ fondoInicial, ...resto }: DatosParaAbrirTurno): Turno {
    return new Turno({
      ...resto,
      id: Identificador.nuevo(),
      fondoInicialEnCentavos: fondoEnCentavos(fondoInicial),
      estado: 'abierto',
    });
  }

  static reconstruir(propiedades: PropiedadesDeTurno): Turno {
    return new Turno(propiedades);
  }

  /** @throws TurnoNoAbierto si el turno ya se cerró: después del cierre no recibe nada. */
  exigirAbierto(): void {
    if (this.propiedades.estado !== 'abierto') throw new TurnoNoAbierto();
  }

  /** @throws TurnoNoAbierto si ya estaba cerrado. */
  cerrar(): void {
    this.exigirAbierto();
    this.propiedades = { ...this.propiedades, estado: 'cerrado' };
  }

  /** @throws TurnoNoEstaCerrado si el turno sigue abierto. */
  reabrir(): void {
    if (this.propiedades.estado !== 'cerrado') throw new TurnoNoEstaCerrado();
    this.propiedades = { ...this.propiedades, estado: 'abierto' };
  }

  /** Copia de solo lectura de sus propiedades, para guardarlo. */
  instantanea(): Readonly<PropiedadesDeTurno> {
    return { ...this.propiedades };
  }
}
