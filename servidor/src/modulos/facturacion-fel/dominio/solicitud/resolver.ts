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
    super('Escriba el motivo: es la única persona y está revisando lo que usted mismo facturó.');
  }
}

export class XmlNoCoincide extends DatoInvalido {
  readonly codigo = 'xml_no_coincide';

  constructor(campos: readonly string[]) {
    super('Ese XML no es el de esta factura.', { campos });
  }
}

interface QuienResuelve {
  usuarioId: string;
  solicitadaPor: string;
  /** Cuántas personas entran a la empresa. */
  personas: number;
  motivo: string | null;
}

/** Nadie resuelve lo que él mismo vendió, salvo un negocio de una persona, con motivo (§7.3). */
export function exigirQuienPuedeResolver({ usuarioId, solicitadaPor, personas, motivo }: QuienResuelve): void {
  if (usuarioId !== solicitadaPor) return;
  if (personas > 1) throw new NadieResuelveLoSuyo();
  if (!motivo) throw new FaltaElMotivo();
}
