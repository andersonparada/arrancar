import type { CuentaBancariaDto, SolicitudDeCuentaBancaria } from '../dto/cuenta-bancaria.dto.js';

/** Lo que la cuenta ya tiene: sirve para decidir si se le puede cambiar el tipo o dar una tarjeta principal. */
export interface UsoDeLaCuenta {
  /** Algún movimiento, vigente o anulado. */
  movimientos: boolean;
  chequeras: boolean;
  /** Otras tarjetas que la tienen como principal. */
  secundarias: boolean;
  /** Solicitudes de aprobación pendientes de la cuenta (como origen o como destino): su monto está en la moneda de la cuenta. */
  solicitudesPendientes: boolean;
}

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasCuentasBancarias {
  listar(): Promise<CuentaBancariaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(cuentaBancariaId: string): Promise<CuentaBancariaDto>;
  /** @throws RecursoNoEncontrado si algo que se eligió no existe o es ajeno. */
  exigirReferencias(solicitud: SolicitudDeCuentaBancaria): Promise<void>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  nombreDe(cuentaBancariaId: string): Promise<string>;
  usoDe(cuentaBancariaId: string): Promise<UsoDeLaCuenta>;
}
