import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import { aCentavos } from './centavos.js';
import {
  MontoInvalido,
  MotivoDeAnulacionInvalido,
  TransferenciaAnulada,
  TransferenciaALaMismaCuenta,
} from './errores.js';
import type { Numeracion } from './numeracion.js';
import type { PatasDeTransferencia } from './patas-de-transferencia.js';

export type TransferenciaId = Identificador<'Transferencia'>;

/** Lo que el usuario puede escribir de una transferencia. */
export interface DatosDeTransferencia {
  cuentaOrigenId: string;
  cuentaDestinoId: string;
  fecha: string;
  monto: string;
  referencia: string | null;
  observaciones: string | null;
  /** El concepto de la pata de la cuenta monetaria al pagar una tarjeta o recibir un adelanto; nulo en las demás. */
  conceptoId?: string | null;
}

export interface PropiedadesDeTransferencia extends DatosDeTransferencia {
  conceptoId: string | null;
  /** La moneda de cada cuenta; `monto` está en la de origen y `montoDestino` en la de destino. */
  monedaOrigen: string;
  monedaDestino: string;
  montoDestino: string;
  /** Equivalente de la pata destino menos el de la origen, en quetzales: positivo es ganancia (§7.2 punto 4). */
  diferencialEnQuetzales: string;
  id: TransferenciaId;
  empresaId: Identificador<'Empresa'>;
  anuladaEn: Date | null;
  motivoDeAnulacion: string | null;
  /** Número correlativo de la empresa; `null` solo en datos anteriores a la numeración. */
  numero: number | null;
  /** Año del correlativo si la empresa lo reinicia cada año; 0 si no. */
  anioDeNumero: number;
}

const MAXIMO_DEL_MOTIVO = 500;

function datosValidos(datos: DatosDeTransferencia): DatosDeTransferencia {
  if (aCentavos(datos.monto) <= 0) throw new MontoInvalido();
  if (datos.cuentaOrigenId === datos.cuentaDestinoId) throw new TransferenciaALaMismaCuenta();
  return datos;
}

/**
 * Mueve dinero entre dos cuentas propias de la misma empresa: el caso de uso
 * `RegistrarTransferencia` crea, junto a ella, una nota de débito en el origen y
 * una de crédito en el destino, enlazadas por `transferenciaId`. No se corrige:
 * se anula (lo que anula también sus dos notas) y se registra otra.
 */
export class Transferencia extends Entidad<TransferenciaId> {
  private constructor(private propiedades: PropiedadesDeTransferencia) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeTransferencia): Transferencia {
    return new Transferencia({
      ...datosValidos(datos),
      conceptoId: datos.conceptoId ?? null,
      monedaOrigen: MONEDA_BASE,
      monedaDestino: MONEDA_BASE,
      montoDestino: datos.monto,
      diferencialEnQuetzales: '0.00',
      empresaId,
      id: Identificador.nuevo(),
      anuladaEn: null,
      motivoDeAnulacion: null,
      numero: null,
      anioDeNumero: 0,
    });
  }

  static reconstruir(propiedades: PropiedadesDeTransferencia): Transferencia {
    return new Transferencia(propiedades);
  }

  /** Le asigna su número correlativo; lo pide quien la registra, junto con sus dos notas. */
  numerar({ numero, anio }: Numeracion): void {
    this.propiedades = { ...this.propiedades, numero, anioDeNumero: anio };
  }

  /** El concepto de la pata de la cuenta monetaria, ya revisado por quien la registra; nulo si ninguna cuenta es tarjeta. */
  fijarConcepto(conceptoId: string | null): void {
    this.propiedades = { ...this.propiedades, conceptoId };
  }

  /** La moneda de cada cuenta, lo que entró a la destino y el diferencial de la conversión, ya calculados por quien la registra. */
  fijarPatas({ origen, destino, montoDestino, diferencialEnQuetzales }: PatasDeTransferencia): void {
    this.propiedades = {
      ...this.propiedades,
      monedaOrigen: origen.moneda,
      monedaDestino: destino.moneda,
      montoDestino,
      diferencialEnQuetzales,
    };
  }

  /** @throws TransferenciaAnulada si ya está anulada; MotivoDeAnulacionInvalido si falta el motivo. */
  anular(motivo: string): void {
    if (this.estaAnulada) throw new TransferenciaAnulada();
    const motivoDeAnulacion = motivo.trim();
    if (!motivoDeAnulacion || motivoDeAnulacion.length > MAXIMO_DEL_MOTIVO) throw new MotivoDeAnulacionInvalido();
    this.propiedades = { ...this.propiedades, anuladaEn: new Date(), motivoDeAnulacion };
  }

  /**
   * Escribe la referencia que dio el banco (después de aprobada); sus dos notas llevan la misma.
   * @throws TransferenciaAnulada si ya está anulada.
   */
  fijarReferenciaDelBanco(referencia: string): void {
    if (this.estaAnulada) throw new TransferenciaAnulada();
    this.propiedades = { ...this.propiedades, referencia };
  }

  get estaAnulada(): boolean {
    return this.propiedades.anuladaEn !== null;
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeTransferencia> {
    return { ...this.propiedades };
  }
}
