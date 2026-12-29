import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { nombreDelMes, type CierreDelMes } from './errores-de-kardex.js';

function mensajeDelCierre(mes: string, { inventario, contabilidad, definitivo }: CierreDelMes): string {
  const cambiaria = 'y esto cambiaría el costo o el saldo de lo que ya se registró en ese mes.';
  if (definitivo) return `${mes} está cerrado en definitivo ${cambiaria} No se puede reabrir: consulte a su contador.`;
  const donde = !contabilidad ? 'el inventario' : inventario ? 'el inventario y en Contabilidad' : 'Contabilidad';
  const reabrir = !contabilidad
    ? 'Pida que lo reabran'
    : inventario
      ? 'Pida que lo reabran en los dos'
      : 'Pida al contador que lo reabra';
  return `${mes} ya está cerrado en ${donde} ${cambiaria} ${reabrir} y repita.`;
}

/** La orden sobre lo recibido sin factura cambiaría un mes cerrado: se rechaza completa. */
export class CambiariaUnMesCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_cerrado';

  constructor(periodo: string, cierre: CierreDelMes, otraSalida?: string) {
    const mensaje = mensajeDelCierre(nombreDelMes(periodo), cierre);
    super(otraSalida ? `${mensaje} ${otraSalida}` : mensaje, { periodo });
  }
}

export class FaltaElPrecio extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_el_precio';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

export class EntradaConPrecio extends ReglaDeNegocioInfringida {
  readonly codigo = 'entrada_con_precio';

  constructor() {
    super('Esa entrada ya tiene precio y ya entró a la bodega.');
  }
}

export class DevolucionMayorQueLoPorFacturar extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_mayor_que_lo_por_facturar';

  constructor(porFacturar: string) {
    super(`De esa entrada solo quedan ${porFacturar} por facturar.`);
  }
}

export class EntradaConDevoluciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'entrada_con_devoluciones';

  constructor() {
    super('Tiene devoluciones vigentes: anúlelas primero.');
  }
}

export class FaltaElMotivoDeLaFoto extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_el_motivo_de_la_foto';

  constructor() {
    super('Escriba por qué reemplaza la foto.');
  }
}
