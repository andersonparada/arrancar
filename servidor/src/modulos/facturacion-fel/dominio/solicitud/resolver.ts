import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export class NadieResuelveLoSuyo extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_resuelve_lo_propio';

  constructor() {
    super('Lo que usted mismo facturó lo tiene que revisar otra persona.');
  }
}

export class FaltaElMotivo extends DatoInvalido {
  readonly codigo = 'motivo_obligatorio';

  constructor() {
    super('Escriba el motivo: nadie más puede resolverla y la facturó usted.');
  }
}

export class XmlNoCoincide extends DatoInvalido {
  readonly codigo = 'xml_no_coincide';

  constructor(campos: readonly string[]) {
    super('Ese XML no es el de esta factura.', { campos });
  }
}

export class SoporteNoActuaPorLaEmpresa extends ReglaDeNegocioInfringida {
  readonly codigo = 'soporte_no_actua_por_la_empresa';

  constructor() {
    super('Soporte no cambia credenciales, no resuelve ni anula facturas: eso lo hace la empresa.');
  }
}

export const PERMISO_DE_RESOLVER = 'facturacion-fel.solicitudes.resolver';

/**
 * Con la credencial se factura a nombre del cliente: soporte no actúa por él. Es fijo, salvo la empresa de práctica,
 * que solo usa el simulador.
 * @throws SoporteNoActuaPorLaEmpresa
 */
export function exigirQueNoSeaSoporte(
  { esSuperacceso }: { esSuperacceso: boolean },
  { esDePractica }: { esDePractica: boolean },
): void {
  if (esSuperacceso && !esDePractica) throw new SoporteNoActuaPorLaEmpresa();
}

interface QuienResuelve {
  usuarioId: string;
  solicitadaPor: string;
  /** Usuarios activos de la empresa, sin soporte, con el permiso de resolver. */
  conPermisoDeResolver: readonly string[];
  motivo: string | null;
}

/**
 * Nadie resuelve lo que él mismo vendió, salvo que no haya otra persona activa que pueda resolver, y entonces con
 * motivo (§7.3, VJ-P12). Devuelve si quedó autoaprobada.
 */
export function exigirQuienPuedeResolver(quien: QuienResuelve): boolean {
  const { usuarioId, solicitadaPor, conPermisoDeResolver, motivo } = quien;
  if (usuarioId !== solicitadaPor) return false;
  if (conPermisoDeResolver.some((persona) => persona !== usuarioId)) throw new NadieResuelveLoSuyo();
  if (!motivo) throw new FaltaElMotivo();
  return true;
}

export class MotivoDeAnulacionNoValido extends DatoInvalido {
  readonly codigo = 'motivo_no_valido';

  constructor() {
    super('Escriba el motivo de la anulación (de 1 a 255 caracteres).');
  }
}

/** El esquema de anulación de la SAT admite de 1 a 255 caracteres (por confirmar). */
export function exigirMotivoDeAnulacion(motivo: string): void {
  if (motivo.trim().length === 0 || motivo.length > 255) throw new MotivoDeAnulacionNoValido();
}
