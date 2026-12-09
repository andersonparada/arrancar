import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { AutorizacionInvalida, AutorizacionRequerida } from '../../dominio/errores-de-funciones.js';
import type { CredencialDeSegundaPersona, PersonasDeLaEmpresa } from '../puertos/puertos-de-autorizacion.js';

/** Lo que se averigua **antes** de abrir la transacción: la verificación de una contraseña es lenta y no debe sostener el candado. */
export interface AutorizacionPrevia {
  /** Si, además de quien pide, hay otra persona activa con el permiso. */
  hayOtras: boolean;
  /** Quien se identificó y sí puede autorizar. */
  autorizadaPor: string | null;
}

/** Quién autoriza al final, ya con la regla aplicada. */
export interface Autorizante {
  autorizadaPor: string;
  /** Nadie más tiene el permiso: el negocio es de una sola persona y queda marcada como autoaprobada. */
  autoaprobada: boolean;
}

/**
 * La autorización de una segunda persona para apagar caja o existencias (§4.8 y §24.8-K): exige a otra persona con
 * el permiso, salvo que en la empresa no haya otra, y entonces queda autoaprobada.
 */
export class SegundaPersona {
  constructor(
    private readonly personas: PersonasDeLaEmpresa,
    private readonly permiso: string,
  ) {}

  /** @throws AutorizacionInvalida si la credencial no es de otra persona con el permiso. */
  async preparar(operador: Operador, credencial?: CredencialDeSegundaPersona): Promise<AutorizacionPrevia> {
    const conElPermiso = await this.personas.conElPermiso(operador.empresaId, this.permiso);
    const otras = conElPermiso.filter((id) => id !== operador.usuarioId);
    if (!credencial) return { hayOtras: otras.length > 0, autorizadaPor: null };
    const usuario = await this.personas.verificarCredencial(credencial);
    if (!usuario || !otras.includes(usuario)) throw new AutorizacionInvalida();
    return { hayOtras: true, autorizadaPor: usuario };
  }

  /** @throws AutorizacionRequerida si hay otra persona con el permiso y no autorizó. */
  static resolver(solicitanteId: string, previa: AutorizacionPrevia): Autorizante {
    if (previa.autorizadaPor) return { autorizadaPor: previa.autorizadaPor, autoaprobada: false };
    if (previa.hayOtras) throw new AutorizacionRequerida();
    return { autorizadaPor: solicitanteId, autoaprobada: true };
  }
}
