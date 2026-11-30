import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Solo se disputa un documento anulado porque su emisor anuló la FEL en la SAT. */
export class DocumentoNoDisputable extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_no_disputable';

  constructor() {
    super('Solo se disputa un documento que su emisor anuló en la SAT (causa «El emisor anuló la FEL en la SAT»).');
  }
}

/** El documento ya tiene una disputa abierta. */
export class DisputaYaAbierta extends ReglaDeNegocioInfringida {
  readonly codigo = 'disputa_ya_abierta';

  constructor() {
    super('El documento ya tiene una disputa abierta.');
  }
}

/** No hay una disputa abierta que cerrar. */
export class DisputaNoAbierta extends ReglaDeNegocioInfringida {
  readonly codigo = 'disputa_no_abierta';

  constructor() {
    super('El documento no tiene una disputa abierta.');
  }
}

/** Con destino Caja chica la disputa se aclara allá, porque el reemplazo también mueve el comprobante. */
export class DisputaSeAclaraEnElDestino extends ReglaDeNegocioInfringida {
  readonly codigo = 'disputa_se_aclara_en_el_destino';

  constructor(destino: string) {
    super(`Aclare la disputa desde ${destino} con «Reemplazar»: allá también se mueve lo que el documento respaldaba.`);
  }
}

/** El documento con que se aclara no sirve: debe ser una factura vigente del mismo proveedor y destino, sin usar. */
export class DocumentoNuevoNoAclara extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_nuevo_no_aclara';

  constructor(razon: string) {
    super(`El documento nuevo no aclara la disputa: ${razon}`);
  }
}

/** El motivo, la prueba de pago o el motivo del cierre faltan o pasan de 300 caracteres. */
export class TextoDeDisputaInvalido extends DatoInvalido {
  readonly codigo = 'texto_de_disputa_invalido';

  constructor(campo: string) {
    super(`Escriba ${campo} (hasta 300 caracteres).`);
  }
}
