import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La empresa no tiene NIT: sin él no se sabe a quién se emite el documento ni se puede validar la FEL. */
export class EmpresaSinNit extends ReglaDeNegocioInfringida {
  readonly codigo = 'empresa_sin_nit';

  constructor() {
    super('La empresa no tiene NIT. Escríbalo en los datos de la empresa para registrar documentos.');
  }
}

/**
 * La empresa no tiene datos fiscales guardados: sin su régimen no se sabe si el IVA es crédito, así que no se supone
 * ninguno. `detalles.seccion` lleva a la sección fiscal del formulario de la empresa.
 */
export class EmpresaSinDatosFiscales extends ReglaDeNegocioInfringida {
  readonly codigo = 'empresa_sin_datos_fiscales';

  constructor() {
    super(
      'La empresa no tiene sus datos fiscales (tipo de persona y régimen). Complételos en la sección fiscal de los datos de la empresa para registrar documentos.',
      { seccion: 'secciones.libro-de-compras' },
    );
  }
}

/** El proveedor está inactivo (él o su papel de proveedor): no se le registran documentos nuevos. */
export class ProveedorInactivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'proveedor_inactivo';

  constructor() {
    super('El proveedor está inactivo: actívelo para registrarle documentos.');
  }
}

/** El tipo de factura no corresponde al régimen del proveedor (pequeño contribuyente o general). */
export class TipoNoCorrespondeAlProveedor extends ReglaDeNegocioInfringida {
  readonly codigo = 'tipo_no_corresponde_al_proveedor';
}

/** Un recibo no es un documento FEL: solo va con la casilla «Se muestra en reportes SAT» desmarcada. */
export class ReciboDebeQuedarFueraDelLibro extends DatoInvalido {
  readonly codigo = 'recibo_debe_quedar_fuera_del_libro';

  constructor() {
    super('Un recibo no va en el libro: elija por qué queda fuera de los reportes SAT.');
  }
}

/** Un documento del libro necesita el NIT del emisor, la serie y la autorización de la FEL. */
export class DatosDeLaFelIncompletos extends DatoInvalido {
  readonly codigo = 'datos_de_la_fel_incompletos';
}

/** El NIT del emisor del documento no es válido o es consumidor final. */
export class NitDelEmisorInvalido extends DatoInvalido {
  readonly codigo = 'nit_del_emisor_invalido';
}

/** El proveedor ya tiene otro NIT: el documento no es de él o el NIT está mal escrito. */
export class NitDelEmisorNoCoincide extends ReglaDeNegocioInfringida {
  readonly codigo = 'nit_del_emisor_no_coincide';

  constructor() {
    super('El NIT del emisor no coincide con el del proveedor. Revise el documento o elija otro proveedor.');
  }
}

/** Una línea no cumple las reglas (concepto, tipo, activo fijo o combustible). */
export class LineaDeDocumentoInvalida extends DatoInvalido {
  readonly codigo = 'linea_de_documento_invalida';
}

/** El costo de una línea no puede ir a la vez a activo fijo y a inventario. */
export class LineaConDosDestinosDelCosto extends DatoInvalido {
  readonly codigo = 'linea_con_dos_destinos_del_costo';

  constructor(numero: number) {
    super(`La línea ${numero} no puede ser a la vez activo fijo e inventario.`);
  }
}

/** Una línea de inventario es siempre un bien: un servicio no entra a una bodega. */
export class InventarioNoEsBien extends DatoInvalido {
  readonly codigo = 'inventario_no_es_bien';

  constructor(numero: number) {
    super(`La línea ${numero} es de inventario: debe ser un bien.`);
  }
}

/** Un catálogo (concepto de gasto o combustible) está inactivo y no se puede usar en documentos nuevos. */
export class CatalogoInactivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'catalogo_inactivo';
}

/** La nota no trae la factura que corrige, o un documento que no es nota trae una factura afectada. */
export class FacturaAfectadaIncoherente extends DatoInvalido {
  readonly codigo = 'factura_afectada_incoherente';
}

/** La factura de la nota no es vigente, no es del mismo proveedor y destino, o no es una factura. */
export class FacturaNoSirveParaLaNota extends ReglaDeNegocioInfringida {
  readonly codigo = 'factura_no_sirve_para_la_nota';
}

/** Las notas de crédito vigentes de una factura, con la nueva, suman más que el total de la factura. */
export class NotaSuperaLaFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_supera_la_factura';

  constructor() {
    super('Las notas de crédito no pueden sumar más que el total de la factura que rebajan más sus notas de débito.');
  }
}

/** El destino elegido no está instalado o no está activo en la cuenta. */
export class DestinoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'destino_no_disponible';

  constructor(destino: string) {
    super(
      `El destino "${destino}" no está activo en esta cuenta: pida a soporte que lo active para registrar documentos hacia él.`,
    );
  }
}

/** Una retención ajustada no cumple las reglas (no se propuso, monto fuera de rango, repetida). */
export class AjusteDeRetencionInvalido extends DatoInvalido {
  readonly codigo = 'ajuste_de_retencion_invalido';
}

/** Cambiar el monto propuesto de una retención exige decir por qué. */
export class MotivoDelAjusteObligatorio extends DatoInvalido {
  readonly codigo = 'motivo_del_ajuste_obligatorio';

  constructor() {
    super('Escriba el motivo de cambiar el monto de la retención.');
  }
}

/** Hay que saber el régimen de ISR y si es agente del IVA de un proveedor sin datos fiscales para calcular lo que se retiene. */
export class FaltanDatosFiscalesDelProveedor extends ReglaDeNegocioInfringida {
  readonly codigo = 'faltan_datos_fiscales_del_proveedor';

  constructor(preguntas: unknown) {
    super(
      'El proveedor no tiene datos fiscales guardados y la empresa retiene impuestos: conteste en qué régimen de ISR está y si es agente de retención del IVA.',
      preguntas,
    );
  }
}

/** El receptor de la FEL (a otra persona) no es un NIT ni un CUI válido. */
export class ReceptorInvalido extends DatoInvalido {
  readonly codigo = 'receptor_invalido';

  constructor(texto: string) {
    super(`"${texto}" no es un NIT ni un CUI válido (revise el dígito verificador).`);
  }
}
