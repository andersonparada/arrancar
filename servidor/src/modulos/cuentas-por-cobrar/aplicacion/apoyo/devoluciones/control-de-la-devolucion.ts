import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { DineroFueraDePlazoSinPermiso } from '../../../dominio/camino-de-devolucion.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { PERMISO_DE_DINERO_FUERA_DE_PLAZO } from '../devoluciones-de-venta/certificada/dependencias.js';
import {
  exigenciaDeBancos,
  permisosParaAutorizar,
  type ExigenciaDeBancos,
} from '../../../dominio/control-de-devolucion.js';
import {
  ACCION_DE_DEVOLVER_CON_APROBACION,
  ACCION_DE_DEVOLVER_DIRECTO,
  hashDeDevolucion,
  type OperacionDeDevolucion,
} from '../../../dominio/devolucion.js';
import { creaMovimiento } from '../../../dominio/medios-de-devolucion.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';
import { resumenDeLaDevolucion } from './resumen-de-la-devolucion.js';
import type { DevolucionRevisada, PeticionDeDevolucion } from './revision-de-devolucion.js';

/** Qué hace falta para registrar una devolución ya revisada. */
export interface ControlPreparado {
  /** `null`: la registra una sola persona. */
  accion: typeof ACCION_DE_DEVOLVER_DIRECTO | typeof ACCION_DE_DEVOLVER_CON_APROBACION | null;
  hash: string;
  montoCentavos: number;
  exigencias: string[][];
  /** El dinero viene de una devolución fuera de plazo: exige su permiso y siempre otra persona. */
  fueraDePlazo: boolean;
  /** Quienes cobraron el dinero de un cobro directo: no pueden autorizar. */
  vetados: string[];
}

/** El nombre que se imprime: el escrito o, si está vacío, el del cliente. */
export const beneficiarioDe = (pedido: PeticionDeDevolucion, { clienteNombre }: DevolucionRevisada): string =>
  pedido.beneficiario ?? clienteNombre;

/** @throws DineroFueraDePlazoSinPermiso */
export function exigirPermisoFueraDePlazo({ fueraDePlazo }: ControlPreparado, permisos: AsignacionesDelUsuario): void {
  if (fueraDePlazo && !tienePermiso(permisos, PERMISO_DE_DINERO_FUERA_DE_PLAZO)) {
    throw new DineroFueraDePlazoSinPermiso();
  }
}

/**
 * Decide si otra persona tiene que autorizar (cobro directo, VU-P2; saldo de una devolución fuera de plazo; o
 * aprobación de Bancos) y calcula en el servidor la huella y el monto de lo que se autoriza.
 */
export class ControlDeLaDevolucion {
  constructor(private readonly dependencias: DependenciasDeDevolver) {}

  async preparar(
    operador: Operador,
    pedido: PeticionDeDevolucion,
    revisada: DevolucionRevisada,
  ): Promise<ControlPreparado> {
    const porBancos = await this.porBancos(operador, pedido, revisada);
    const directos = revisada.cobros.filter(({ forma }) => forma === 'directo');
    const { fueraDePlazo } = revisada;
    const pideOtra = directos.length > 0 || fueraDePlazo;
    const accion = porBancos ? ACCION_DE_DEVOLVER_CON_APROBACION : pideOtra ? ACCION_DE_DEVOLVER_DIRECTO : null;
    const operacion = operacionDe(pedido, revisada, porBancos);
    return {
      accion,
      hash: hashDeDevolucion(operacion),
      montoCentavos: revisada.origenes.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0),
      exigencias: permisosParaAutorizar(porBancos, pideOtra),
      fueraDePlazo,
      vetados: directos.flatMap(({ creadoPor }) => (creadoPor ? [creadoPor] : [])),
    };
  }

  /** Lo que lee quien va a autorizar. */
  resumen(operador: Operador, pedido: PeticionDeDevolucion, revisada: DevolucionRevisada): Promise<string> {
    return resumenDeLaDevolucion(this.dependencias, operador, { pedido, revisada });
  }

  private async porBancos(
    operador: Operador,
    pedido: PeticionDeDevolucion,
    revisada: DevolucionRevisada,
  ): Promise<ExigenciaDeBancos | null> {
    const { medio, bancosActivo, fecha, origenes, clienteNombre } = revisada;
    if (!creaMovimiento(medio, bancosActivo) || (medio !== 'cheque' && medio !== 'nota_de_debito')) return null;
    const { aprobaciones, clientes, reloj } = this.dependencias;
    const { encendida, acumula } = await aprobaciones.control(operador, medio);
    if (!encendida) return null;
    const beneficiario = beneficiarioDe(pedido, revisada);
    const montoCentavos = origenes.reduce((suma, origen) => suma + origen.montoCentavos, 0);
    const pago = { tipo: medio, beneficiario, montoCentavos, fecha };
    const { aprobadores } = await aprobaciones.evaluar(operador, pago);
    const nombres = [clienteNombre, ...(await clientes.nombresDelCliente(pedido.clienteId))];
    const hoy = await reloj.hoy(operador);
    return exigenciaDeBancos(
      { encendida, acumula, aprobadores },
      { fecha, hoy, beneficiario, nombresDelCliente: nombres },
    );
  }
}

/** Todo lo que se paga, como se firma en la huella. */
function operacionDe(
  pedido: PeticionDeDevolucion,
  revisada: DevolucionRevisada,
  porBancos: ExigenciaDeBancos | null,
): OperacionDeDevolucion {
  const { fecha, medio, origenes, recibidoPor, motivo } = revisada;
  return {
    ...{ clienteId: pedido.clienteId, fecha, medio, origenes, recibidoPor, motivo },
    ...salidaPorBancos(pedido, revisada),
    referencia: pedido.referencia ?? null,
    soloAprobador: porBancos?.soloAprobador ?? false,
  };
}

/** De qué cuenta o chequera sale y a nombre de quién; vacío si no pasa por Bancos. */
function salidaPorBancos(pedido: PeticionDeDevolucion, revisada: DevolucionRevisada) {
  if (!creaMovimiento(revisada.medio, revisada.bancosActivo)) return {};
  const beneficiario = beneficiarioDe(pedido, revisada);
  if (revisada.medio !== 'cheque') return { beneficiario, cuentaBancariaId: pedido.cuentaBancariaId ?? null };
  return { beneficiario, chequeraId: pedido.chequeraId ?? null, noNegociable: pedido.noNegociable ?? true };
}
