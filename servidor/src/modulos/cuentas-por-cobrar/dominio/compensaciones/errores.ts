import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';

/** En una compensación no entra dinero: no hay recibo que entregar. */
export class CompensacionSinRecibo extends ReglaDeNegocioInfringida {
  readonly codigo = 'compensacion_sin_recibo';

  constructor(numero: string | null) {
    super(
      `No entró dinero: no hay recibo. Imprima la liquidación de la compensación ${numero ?? ''} en Compensaciones.`,
    );
  }
}

/** El cobro es la mitad de una compensación: solo se deshace desde ella, junto con el pago. */
export class CobroDeCompensacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_de_compensacion';

  constructor(numero: string | null) {
    super(`Es parte de la compensación ${numero ?? ''}. Anúlela desde Compensaciones.`);
  }
}

export class DocumentosDeCompensacionInvalidos extends DatoInvalido {
  readonly codigo = 'documentos_de_compensacion_invalidos';

  constructor() {
    super('Elija de 1 a 100 documentos de cada lado.', { campo: 'porCobrar' });
  }
}

export class LadosQueNoCuadran extends DatoInvalido {
  readonly codigo = 'lados_que_no_cuadran';

  constructor() {
    super('Lo que se cobra y lo que se paga deben sumar lo mismo.', { campo: 'porPagar' });
  }
}

export class FechaDeCompensacionInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_compensacion_invalida';

  constructor(minima: string | null) {
    const desde = minima ? ` ni anterior al ${minima.split('-').reverse().join('/')}` : '';
    super(`La fecha de la compensación no puede ser futura${desde}.`, { campo: 'fecha' });
  }
}

/** Fecharla en otro mes la mueve en la suma del mes: se pide el motivo. */
export class MotivoDeLaFechaObligatorio extends DatoInvalido {
  readonly codigo = 'motivo_de_la_fecha_obligatorio';

  constructor() {
    super('La fecha es de otro mes: escriba el motivo.', { campo: 'motivoDeLaFecha' });
  }
}

export class RespaldoIncompleto extends DatoInvalido {
  readonly codigo = 'respaldo_incompleto';

  constructor() {
    super('Escriba el número y la fecha de la escritura o del contrato.', { campo: 'numeroDeRespaldo' });
  }
}

export class CompensacionEntreDistintos extends ReglaDeNegocioInfringida {
  readonly codigo = 'compensacion_entre_distintos';

  constructor() {
    super('El cliente y el proveedor deben ser la misma persona o empresa.');
  }
}

export class FaltaDescontarRetencion extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_descontar_una_retencion';

  constructor(documento: string, centavos: number) {
    super(`Falta descontar una retención de Q${deCentavos(centavos)} en ${documento}. Regístrela primero.`);
  }
}

export class RetencionPorConfirmarAlCobrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_por_confirmar_al_cobrar';

  constructor(documentos: readonly string[]) {
    super(
      `¿Le van a retener en ${documentos.join(', ')}? Si es así, registre primero la retención o deje ese saldo sin compensar; si no, confírmelo.`,
      { campo: 'confirmoSinRetencionPorCobrar' },
    );
  }
}

export class CompensacionRepetidaYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'compensacion_repetida_ya_anulada';

  constructor(numero: string) {
    super(`Esta compensación ya se había guardado como ${numero} y después se anuló. Empiece una nueva.`);
  }
}

/** El papel firmado es la prueba del acuerdo: no se reemplaza. */
export class ArchivoDeCompensacionYaPuesto extends ReglaDeNegocioInfringida {
  readonly codigo = 'archivo_de_compensacion_ya_puesto';

  constructor() {
    super('Esa compensación ya tiene su acuerdo adjunto y no se reemplaza.');
  }
}

export class CompensacionYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'compensacion_ya_anulada';

  constructor() {
    super('Esa compensación ya está anulada.');
  }
}

/** Lo firmado obliga a las dos partes: anularlo por un solo lado no revive la deuda ante la otra. */
export class AnulacionSinAcuerdo extends DatoInvalido {
  readonly codigo = 'anulacion_sin_acuerdo';

  constructor() {
    super('Escriba el acuerdo de ambos para anular, o marque que fue un error de registro y no se llegó a firmar.', {
      campo: 'referenciaDeAnulacion',
    });
  }
}

export class UmbralPorConfirmar extends ReglaDeNegocioInfringida {
  readonly codigo = 'umbral_de_bancarizacion_por_confirmar';

  constructor(aviso: string) {
    super(`${aviso} Para compensar de todos modos, confírmelo.`, { campo: 'confirmoElUmbral' });
  }
}

export class CompensacionBloqueadaPorElUmbral extends ReglaDeNegocioInfringida {
  readonly codigo = 'compensacion_bloqueada_por_el_umbral';

  constructor(aviso: string) {
    super(`${aviso} Su empresa no permite compensar así sin escritura pública.`, { campo: 'tipoDeRespaldo' });
  }
}
