import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

const legible = (fecha: string): string => fecha.split('-').reverse().join('/');

/** Un dato del saldo inicial que no cumple su regla; `detalles.campo` dice cuál. */
export class DatoDeSaldoInicialInvalido extends DatoInvalido {
  readonly codigo = 'dato_de_saldo_inicial_invalido';

  constructor(campo: string, mensaje: string) {
    super(mensaje, { campo });
  }
}

export class EmisionNoAnteriorAlInicio extends DatoInvalido {
  readonly codigo = 'emision_no_anterior_al_inicio';

  constructor(fechaDeInicio: string) {
    super(
      `La fecha debe ser anterior a la fecha de inicio (${legible(fechaDeInicio)}): lo posterior se registra como venta, documento o cobro.`,
      { campo: 'fechaEmision' },
    );
  }
}

export class FechaDeInicioSinRegistrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'fecha_de_inicio_sin_registrar';

  constructor() {
    super('Registre primero la fecha de inicio de la empresa.');
  }
}

export class CargaInicialCerradaParaSaldos extends ReglaDeNegocioInfringida {
  readonly codigo = 'carga_inicial_cerrada';

  constructor() {
    super('La carga inicial ya se cerró: los saldos iniciales no se pueden cambiar.');
  }
}

export class SaldoInicialRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_repetido';

  constructor(etiqueta: string) {
    super(`El documento ${etiqueta} de ese cliente ya está cargado como saldo inicial.`);
  }
}

export class SaldoInicialConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_con_movimientos';

  constructor() {
    super('Este saldo inicial ya tiene cobros, abonos, ajustes o devoluciones: anúlelos antes de cambiarlo.');
  }
}

export class SaldoInicialPosteriorAlInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_posterior_al_inicio';

  constructor(cantidad: number, fechaDeInicio: string) {
    super(
      `Ventas y cobros tiene ${cantidad} saldo(s) inicial(es) de clientes con fecha igual o posterior al ${legible(fechaDeInicio)}: corríjalos antes de cambiar la fecha de inicio.`,
    );
  }
}

export class MovimientoAnteriorAlNuevoInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_anterior_al_nuevo_inicio';

  constructor({ fecha, incluyeVentas }: { fecha: string; incluyeVentas: boolean }) {
    const salida = incluyeVentas
      ? ', o anule la venta si la va a cargar como saldo inicial. Si la anula, un reporte con corte entre la fecha de inicio y el día en que la anuló mostrará las dos deudas'
      : '';
    super(
      `Ventas y cobros tiene ventas fiadas con saldo, movimientos de saldos iniciales o dinero a favor de clientes desde el ${legible(fecha)}. Elija esa fecha o una anterior${salida}.`,
    );
  }
}
