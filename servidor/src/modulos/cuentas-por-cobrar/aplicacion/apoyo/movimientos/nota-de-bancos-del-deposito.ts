import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { BancosNoDisponible } from '../../../dominio/cobros/errores-de-cobros.js';
import { DatosDeBancosContradictorios, DepositoSeConfirmaEnBancos } from '../../../dominio/errores-de-movimientos.js';
import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-caja.js';
import { exigirNotaLigable } from '../../../dominio/nota-de-bancos-para-caja.js';
import type { DatosDeBancosDelDeposito } from '../../dto/movimiento.dto.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';

const traeDatosDeBancos = (datos: DatosDeBancosDelDeposito): boolean =>
  Boolean(datos.cuentaBancariaId || datos.movimientoDeBancoId);

/**
 * La nota de Bancos que confirma un depósito de caja (VCJ-10): con Bancos activo, o se registra una nota de crédito en la
 * cuenta indicada, o se liga una que ya existe (crédito vigente, del mismo monto, sin otro documento ni otro uso). Sin
 * Bancos (la caja encendida desde antes de exigirlo) no hay nota y el depósito lo confirma otra persona. Un traslado no
 * pasa por Bancos.
 * @returns El id del movimiento de Bancos, o `null` si no corresponde ninguno.
 * @throws DepositoSeConfirmaEnBancos si faltan los datos de Bancos; DatosDeBancosContradictorios si vienen la cuenta y la nota.
 * @throws BancosNoDisponible si se piden datos de Bancos y el módulo no está activo; NotaDeBancosNoSirve.
 */
export async function notaDeBancosDelDeposito(
  dependencias: DependenciasDeMovimientos,
  operador: Operador,
  pedido: { movimiento: PropiedadesDeMovimiento; datos: DatosDeBancosDelDeposito },
): Promise<string | null> {
  const { movimiento, datos } = pedido;
  if (movimiento.tipo !== 'deposito') return null;
  if (!(await dependencias.funciones.bancosActivo(operador.cuentaId))) {
    if (traeDatosDeBancos(datos)) throw new BancosNoDisponible();
    return null;
  }
  if (datos.cuentaBancariaId && datos.movimientoDeBancoId) throw new DatosDeBancosContradictorios();
  if (datos.movimientoDeBancoId)
    return ligarNotaExistente(dependencias, operador, { movimiento, notaId: datos.movimientoDeBancoId });
  if (!datos.cuentaBancariaId) throw new DepositoSeConfirmaEnBancos();
  return registrarNota(dependencias, operador, { movimiento, cuentaBancariaId: datos.cuentaBancariaId, datos });
}

async function ligarNotaExistente(
  dependencias: DependenciasDeMovimientos,
  operador: Operador,
  pedido: { movimiento: PropiedadesDeMovimiento; notaId: string },
): Promise<string> {
  const { movimiento, notaId } = pedido;
  exigirNotaLigable(await dependencias.notasDeBancos.buscar(notaId), movimiento.montoEnCentavos);
  await dependencias.ordenesAlBanco.ligar(operador, {
    movimientoDeCajaId: movimiento.id.valor,
    movimientoDeBancoId: notaId,
  });
  return notaId;
}

async function registrarNota(
  dependencias: DependenciasDeMovimientos,
  operador: Operador,
  pedido: { movimiento: PropiedadesDeMovimiento; cuentaBancariaId: string; datos: DatosDeBancosDelDeposito },
): Promise<string> {
  const { movimiento, cuentaBancariaId, datos } = pedido;
  const { movimientoId } = await dependencias.ordenesAlBanco.registrar(operador, {
    movimientoDeCajaId: movimiento.id.valor,
    cuentaBancariaId,
    fecha: datos.fecha ?? (await dependencias.reloj.hoy(operador)),
    montoCentavos: movimiento.montoEnCentavos,
    referencia: datos.referencia ?? movimiento.referencia,
  });
  return movimientoId;
}
