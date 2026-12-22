import { AccesoDenegado, RecursoEnUso } from '../../../../core/compartido/aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';

/** Condonar un saldo (terminar un anticipo o una deuda con el patrono que aún debe) pide su propio permiso (§31.3). */
export class CondonarSinPermiso extends AccesoDenegado {
  override readonly codigo = 'anticipos_sin_permiso';

  constructor() {
    super('Para terminar un anticipo o una deuda con saldo (condonarlo) necesita el permiso de condonar anticipos.');
  }
}

/** El anticipo ya se pagó o se anuló (por ejemplo, otro pago llegó primero): no se paga dos veces (HTTP 409). */
export class AnticipoYaNoEstaPorPagar extends RecursoEnUso {
  override readonly codigo: string = 'anticipo_no_esta_por_pagar';

  constructor() {
    super('Ese anticipo no está por pagar: ya se pagó o se anuló.');
  }
}

/** Bancos no pudo revertir el movimiento del anticipo (por ejemplo, ya está conciliado): no se anula (§31.4). */
export class AnticipoSinReversaEnBancos extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_sin_reversa_en_bancos';

  constructor(motivoDeBancos: string) {
    super(
      `Bancos no puede anular el movimiento de este anticipo (${motivoDeBancos}). Termínelo con saldo (eso es condonarlo) o espere a que el trabajador devuelva el dinero.`,
    );
  }
}

/** El dinero sí se movió: no es un error de registro, hay otro camino (HTTP 409). */
export class NoEsErrorDeRegistro extends RecursoEnUso {
  override readonly codigo: string;

  constructor(camino: 'registre_un_abono' | 'condone_el_anticipo') {
    super(
      camino === 'registre_un_abono'
        ? 'Si el trabajador devolvió el dinero, no lo anule: registre un abono.'
        : 'Si el dinero salió y no se le va a cobrar, es una condonación: termine o anule el anticipo sin marcar error.',
    );
    this.codigo = camino;
  }
}
