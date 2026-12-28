import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la cosecha no cumple sus reglas. */
export class CosechaInvalida extends DatoInvalido {
  readonly codigo = 'cosecha_invalida';
}

/** La fecha de la cosecha no cabe en el ciclo ni en la vida de la empresa. */
export class FechaDeCosechaInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_cosecha_invalida';
}

/** El artículo cosechado no es un producto del cultivo del ciclo. */
export class ProductoNoEsDelCultivo extends DatoInvalido {
  readonly codigo = 'producto_no_es_del_cultivo';

  constructor() {
    super('El artículo no es un producto del cultivo de este ciclo: agréguelo en los productos del cultivo.');
  }
}

/** El producto es de otro destino del cultivo (el grano en un ciclo de silo, por ejemplo). */
export class ProductoDeOtroDestino extends DatoInvalido {
  readonly codigo = 'producto_de_otro_destino';

  constructor() {
    super('Ese producto es de otro destino del cultivo: el ciclo no lo da.');
  }
}

/** Para repartir el costo entre varios productos hace falta el precio de referencia de cada uno. */
export class PrecioDeReferenciaFaltante extends DatoInvalido {
  readonly codigo = 'precio_de_referencia_faltante';

  constructor(
    mensaje = 'Para repartir el costo entre varios productos o calidades, cada uno necesita su precio de referencia. ' +
      'Se escribe en la ficha del cultivo, en «Editar productos».',
  ) {
    super(mensaje);
  }
}

/** El ciclo está cerrado o anulado: no admite cosechas nuevas ni anular las que tiene. */
export class CosechaDeCicloCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_no_abierto';

  constructor() {
    super('El ciclo está cerrado o anulado: reábralo para cambiar sus cosechas.');
  }
}

/** Un subproducto llega con el ciclo ya cerrado: no se cambia un cierre hecho (respuesta del 2026-12-14, CU-7). */
export class SubproductoDeCicloCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'subproducto_de_ciclo_cerrado';

  constructor() {
    super(
      'El ciclo ya está cerrado y la empresa no recibe subproductos después del cierre. Véndalo directo como otro ingreso, sin pasarlo por la bodega, o, si el período lo permite, reabra el ciclo (o pida que lo reabran) para incluirlo en su costo.',
    );
  }
}

/**
 * La empresa recibe subproductos de ciclos cerrados como otros ingresos, pero Contabilidad no tiene cuenta para ellos:
 * sin ella el hecho contable quedaría por resolver (respuesta del 2026-12-21, P2). El mensaje es para quien pesa: no habla
 * de cuentas; el detalle dice qué rol falta enlazar al administrador.
 */
export class OtrosIngresosSinEnlace extends ReglaDeNegocioInfringida {
  readonly codigo = 'otros_ingresos_sin_enlace';

  constructor(rolesPorEnlazar: readonly string[]) {
    super(
      'La configuración para registrar subproductos de ciclos cerrados no está completa. Avise al administrador. Mientras tanto puede venderlo directo o darle entrada a costo cero.',
      { rolesPorEnlazar },
    );
  }
}

/** La empresa configuró no aceptar la cosecha de un coproducto sin el principal. */
export class CoproductoSinPrincipalRechazado extends ReglaDeNegocioInfringida {
  readonly codigo = 'coproducto_sin_principal_rechazado';

  constructor() {
    super('La empresa no acepta cosechar un coproducto sin el producto principal: regístrelos en la misma cosecha.');
  }
}

/** La empresa configuró no aceptar la cosecha de un subproducto solo. */
export class SubproductoSoloRechazado extends ReglaDeNegocioInfringida {
  readonly codigo = 'subproducto_solo_rechazado';

  constructor() {
    super('La empresa no acepta cosechar un subproducto solo: regístrelo junto con el producto principal.');
  }
}

/** Se cosechó antes de que pasara la carencia del último insumo aplicado y la empresa pidió bloquearlo. */
export class CosechaAntesDeLaCarencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'cosecha_antes_de_la_carencia';

  constructor(carenciaHasta: string) {
    super(`No se puede cosechar hasta el ${carenciaHasta}: la carencia del último insumo aplicado no ha pasado.`);
  }
}

/** La cosecha ya estaba anulada. */
export class CosechaYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'cosecha_ya_anulada';

  constructor() {
    super('La cosecha ya está anulada.');
  }
}

/** El ciclo cerró hace más días de los que la empresa recibe subproductos (`cultivos.cosechas.dias_subproducto_tras_cierre`). */
export class SubproductoFueraDeVentana extends ReglaDeNegocioInfringida {
  readonly codigo = 'subproducto_fuera_de_ventana';

  constructor(fechaLimite: string) {
    super(
      `El ciclo ya no recibe subproductos: se podía anotar hasta el ${fechaLimite}. Véndalo directo como otro ingreso, sin pasarlo por la bodega.`,
    );
  }
}

/** Un subproducto del ciclo cerrado no puede tener fecha anterior al cierre: se cambiaría un cierre ya hecho. */
export class CosechaAnteriorAlCierre extends ReglaDeNegocioInfringida {
  readonly codigo = 'cosecha_anterior_al_cierre';

  constructor(fechaDeCierre: string) {
    super(`El subproducto de un ciclo cerrado no puede tener fecha anterior al cierre (${fechaDeCierre}).`);
  }
}

/** Con `costo_cero` tras el cierre solo entra un subproducto de poca importancia (NIIF para las Pymes 13.10). */
export class SubproductoImportanteTrasCierre extends ReglaDeNegocioInfringida {
  readonly codigo = 'subproducto_importante_tras_cierre';

  constructor(umbral: number) {
    super(
      `Este subproducto vale más del ${umbral} % de lo cosechado en el ciclo y no puede entrar a costo cero con el ciclo cerrado. Véndalo directo como otro ingreso, sin pasarlo por la bodega, o, si el período lo permite, reabra el ciclo (o pida que lo reabran).`,
    );
  }
}
