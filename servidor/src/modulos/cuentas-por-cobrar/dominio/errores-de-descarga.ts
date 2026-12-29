import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Lo que descarga existencias no se vende si la empresa no controla existencias o no tiene Inventarios (§24.2). */
export class RequiereInventarios extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_inventarios';

  constructor(producto?: string) {
    super(
      producto
        ? `«${producto}» descarga existencias: se vende con Inventarios y el control de existencias encendidos.`
        : 'Esto necesita Inventarios y el control de existencias encendidos.',
    );
  }
}

/** La venta con receta llega con el módulo de Producción (REC-5). */
export class RequiereProduccion extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_produccion';

  constructor(producto: string) {
    super(`«${producto}» descarga por receta: todavía no se puede vender sin Producción.`);
  }
}

/** La caja no tiene bodega de la que descargar (§24.2). */
export class CajaSinBodega extends ReglaDeNegocioInfringida {
  readonly codigo = 'caja_sin_bodega';

  constructor() {
    super('La caja no tiene bodega: la asigna quien administra la cuenta, en Cajas.');
  }
}

/** La orden al kardex corre con los permisos de quien vende: necesita la bodega de la caja (§9.1). */
export class UsuarioSinBodegaDeLaCaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'usuario_sin_bodega_de_la_caja';

  constructor() {
    super('No tiene acceso a la bodega de la que descarga esta caja: pida que se la asignen.');
  }
}

/** No alcanza la existencia y la empresa pide bloquear la venta (`inventario.sin_existencia`). */
export class SinExistencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_existencia';

  constructor(producto: string, articuloId: string | null) {
    super(`No hay existencia suficiente de «${producto}» en la bodega de la caja.`, { articuloId });
  }
}

/** A algo que se hace al momento le falta un ingrediente: no sale a medias. */
export class SinIngrediente extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_existencia';

  constructor(
    producto: string,
    readonly faltantes: string[],
  ) {
    super(`No hay existencia suficiente para «${producto}» en la bodega de la caja: falta ${faltantes.join(', ')}.`);
  }
}

/** Vender producto vencido está prohibido (Decreto 006-2003): ni se vende ni queda por descargar. */
export class LoteVencido extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_vencido';

  constructor(producto: string, lote: { codigo: string; fechaDeVencimiento: string }) {
    const vencimiento = lote.fechaDeVencimiento.split('-').reverse().join('/');
    super(
      `El lote ${lote.codigo} de «${producto}» venció el ${vencimiento} y no se puede vender. En Inventarios devuélvalo al proveedor, delo de baja con un ajuste por perecedero o vencimiento con su acta, o corrija la fecha si se digitó mal.`,
    );
  }
}

/** La empresa deja sacar un lote vencido, pero solo con la autorización de otra persona. */
export class AutorizacionDeLoteVencidoRequerida extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizacion_de_lote_vencido_requerida';

  constructor(producto: string, codigoDelLote: string) {
    super(
      `El lote ${codigoDelLote} de «${producto}» está vencido: no se vende al público, ni con autorización. Solo puede venderse como alimento para animales, para reproceso o para reciclaje, y con la autorización de otra persona.`,
    );
  }
}

export class FaltaMotivoDeLoteVencido extends DatoInvalido {
  readonly codigo = 'falta_motivo_de_lote_vencido';

  constructor() {
    super(
      'Elija para qué sale el lote vencido: alimento para animales, reproceso, reciclaje u otro, con su explicación.',
    );
  }
}

/** Un lote vencido sale completo o no sale: nunca queda por descargar. */
export class LoteVencidoInsuficiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_vencido_insuficiente';

  constructor(lote: { codigo: string; fechaDeVencimiento: string; disponible: string; unidad: string }) {
    const vencimiento = lote.fechaDeVencimiento.split('-').reverse().join('/');
    super(
      `Del lote ${lote.codigo}, vencido el ${vencimiento}, solo hay ${lote.disponible} ${lote.unidad}. Baje la cantidad o quite el producto.`,
    );
  }
}

/** Lo repartido entre lotes debe sumar exactamente lo vendido: no hay descargas parciales. */
export class RepartoDeLotesIncorrecto extends DatoInvalido {
  readonly codigo = 'reparto_de_lotes_incorrecto';

  constructor(vendido: string) {
    super(`Las cantidades de los lotes deben sumar exactamente lo vendido: ${vendido}.`);
  }
}

/** Al descargar lo pendiente no alcanzó: se dice hasta qué fecha debe estar la existencia (§7.4, CV-6). */
export class SinExistenciaAlDescargar extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_existencia';

  constructor(producto: string, fecha: string, faltantes: string[] = []) {
    const falta = faltantes.length ? ` (falta ${faltantes.join(', ')})` : '';
    const dia = fecha.split('-').reverse().join('/');
    super(
      `No hay existencia suficiente de «${producto}» al ${dia}${falta}. Registre la compra real con fecha del ${dia} o anterior, o un ajuste o conteo con su soporte; si la venta fue un error, anúlela. Nunca cambie la fecha de una compra para que cuadre.`,
    );
  }
}

/** «El lote no está en la lista» solo sirve cuando la empresa deja vender lo que luego se descarga. */
export class LotePorRegistrarNoAdmitido extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_por_registrar_no_admitido';

  constructor(producto: string) {
    super(
      `«${producto}»: la empresa no deja vender lo que no está registrado. Registre la entrada del lote y elíjalo en la lista.`,
    );
  }
}

/** Con solo vencidos, «no está en la lista» serviría para vender uno sin autorización. */
export class SoloQuedanLotesVencidos extends ReglaDeNegocioInfringida {
  readonly codigo = 'solo_quedan_lotes_vencidos';

  constructor(producto: string) {
    super(
      `De «${producto}» solo quedan lotes vencidos: registre la entrada del lote nuevo o dé de baja el vencido en Inventarios.`,
    );
  }
}

/** La línea ya no está por descargar: otra persona la descargó o se anuló la venta. */
export class LineaNoPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_no_pendiente';

  constructor() {
    super('La línea ya no está por descargar: actualice la bandeja.');
  }
}

/** Al anular una venta con mercadería siempre se pregunta si volvió y, si no, por qué (§11.2). */
export class FaltaSaberSiVolvio extends DatoInvalido {
  readonly codigo = 'falta_saber_si_volvio';

  constructor() {
    super('Indique si la mercadería volvió y, si no volvió, por qué.');
  }
}

/** La salida especial necesita su soporte escrito, como ya lo pide Inventarios. */
export class FaltaElSoporte extends DatoInvalido {
  readonly codigo = 'falta_el_soporte';

  constructor() {
    super('Escriba el soporte de la salida (acta de donación, autorización del retiro…).');
  }
}

/** Pasar productos a «sin control de existencia» solo aplica con el control de existencias apagado. */
export class ControlDeExistenciasEncendido extends ReglaDeNegocioInfringida {
  readonly codigo = 'control_de_existencias_encendido';

  constructor() {
    super('Con el control de existencias encendido, lo que lleva existencia se sigue vendiendo desde su artículo.');
  }
}
