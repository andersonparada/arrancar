import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  cuadrarElDeposito,
  exigirFechaDelDeposito,
  exigirRecibosDepositables,
  totalDelDeposito,
  type DepositoDeEfectivo,
  type ReciboPorDepositar,
} from '../../../dominio/cobros/deposito-de-efectivo.js';
import { DatoDeCobroFaltante, MontoDeCobroInvalido } from '../../../dominio/cobros/errores-de-cobros.js';
import { DepositoYaAnulado } from '../../../dominio/cobros/errores-de-depositos.js';
import { medirLaCorreccion } from '../../../dominio/cobros/tope-de-la-correccion.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';
import type { CierresDelDeposito, RepositorioDeDepositosDeEfectivo } from '../../puertos/puertos-de-depositos.js';
import type { PeticionDeDeposito } from './registrar-el-deposito.js';
import { cifrasDeLaCorreccion } from './dinero-sin-el-anterior.js';
import { huellaDeCorreccion } from './huella-de-correccion.js';

export interface PeticionDeCorreccion extends PeticionDeDeposito {
  motivoDeCorreccion: string;
}

export interface PiezasDeCorreccion {
  depositos: Pick<RepositorioDeDepositosDeEfectivo, 'bloquear' | 'bloquearRecibos'>;
  dinero: DineroGuardado;
  cierres: CierresDelDeposito;
  reloj: Reloj;
}

/** El depósito que se corrige, con la fila bloqueada. @throws RecursoNoEncontrado, DepositoYaAnulado */
export async function anteriorPorCorregir(piezas: PiezasDeCorreccion, id: string): Promise<DepositoDeEfectivo> {
  const anterior = await piezas.depositos.bloquear(id);
  if (anterior === null) throw new RecursoNoEncontrado('El depósito');
  if (anterior.estado === 'anulado') throw new DepositoYaAnulado();
  return anterior;
}

/** Los recibos pedidos; los del depósito que se corrige cuentan como pendientes. */
async function recibosDeLaCorreccion(piezas: PiezasDeCorreccion, anterior: DepositoDeEfectivo, ids: string[]) {
  const bloqueados = await piezas.depositos.bloquearRecibos(ids);
  const recibos: ReciboPorDepositar[] = bloqueados.map((recibo) =>
    recibo.depositoDeEfectivoId === anterior.id ? { ...recibo, depositoDeEfectivoId: null } : recibo,
  );
  exigirRecibosDepositables(ids, recibos);
  return recibos;
}

/** Con el mes conciliado o cerrado las dos anotaciones van hoy y no hace falta otra persona. */
async function fechasDe(
  piezas: PiezasDeCorreccion,
  operador: Operador,
  { anterior, pedido }: { anterior: DepositoDeEfectivo; pedido: PeticionDeCorreccion },
) {
  const hoy = await piezas.reloj.hoy(operador);
  const fecha = pedido.fecha ?? anterior.fecha;
  const cerrado =
    (await piezas.cierres.estaCerrada(operador, anterior.cuentaBancariaId, anterior.fecha)) ||
    (await piezas.cierres.estaCerrada(operador, pedido.cuentaBancariaId, fecha));
  return { hoy, cerrado, fecha: cerrado ? hoy : fecha, fechaDeReversa: cerrado ? hoy : anterior.fecha };
}

function montosDe(pedido: PeticionDeCorreccion, recibos: ReciboPorDepositar[]) {
  const montoDepositadoCentavos = aCentavos(pedido.montoDepositado);
  if (montoDepositadoCentavos <= 0) throw new MontoDeCobroInvalido('Lo depositado debe ser mayor que cero.');
  const montoSinReciboCentavos = aCentavos(pedido.montoSinRecibo ?? '0');
  const totalCentavos = totalDelDeposito(recibos, montoSinReciboCentavos);
  return { montoDepositadoCentavos, montoSinReciboCentavos, totalCentavos };
}

const mismos = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();

interface Medicion {
  anterior: DepositoDeEfectivo;
  pedido: PeticionDeCorreccion;
  recibos: ReciboPorDepositar[];
  fechas: { hoy: string; fecha: string; fechaDeReversa: string };
}

/** Mide el depósito nuevo como si el anterior ya estuviera revertido. */
async function calcular(piezas: PiezasDeCorreccion, { anterior, pedido, recibos, fechas }: Medicion) {
  const { fecha, hoy, fechaDeReversa } = fechas;
  const montos = montosDe(pedido, recibos);
  const { montoSinReciboCentavos, totalCentavos, montoDepositadoCentavos } = montos;
  const del = { ...anterior, totalCentavos: anterior.totalDeRecibosCentavos };
  const cifras = await cifrasDeLaCorreccion(
    piezas.dinero,
    { fecha, fechaDelAnterior: anterior.fecha, hoy },
    { ...del, fechaDeReversa },
  );
  const medida = medirLaCorreccion(cifras, del, {
    ...{ fecha, montoSinReciboCentavos, totalCentavos, motivo: pedido.motivoDeExceso },
    mismosRecibos: mismos(anterior.cobroIds, pedido.cobroIds),
    recibos,
  });
  const cuadre = cuadrarElDeposito(totalCentavos, {
    montoDepositadoCentavos,
    motivoDeDiferencia: pedido.motivoDeDiferencia,
  });
  return {
    ...{ fecha, montoDepositadoCentavos, montoSinReciboCentavos, ...medida, ...cuadre },
    habiaSinReciboCentavos: cifras.restoDeSuFechaCentavos,
  };
}

/**
 * Revisa y mide una corrección sin escribir nada: lo usan quien la hace y quien pide la autorización, así la huella y
 * las cifras son las mismas.
 */
export async function prepararCorreccion(
  piezas: PiezasDeCorreccion,
  operador: Operador,
  { id, pedido }: { id: string; pedido: PeticionDeCorreccion },
) {
  const motivo = pedido.motivoDeCorreccion.trim();
  if (motivo === '') throw new DatoDeCobroFaltante('motivoDeCorreccion', 'Escriba el motivo de la corrección.');
  const anterior = await anteriorPorCorregir(piezas, id);
  const recibos = await recibosDeLaCorreccion(piezas, anterior, pedido.cobroIds);
  const { cerrado, ...fechas } = await fechasDe(piezas, operador, { anterior, pedido });
  exigirFechaDelDeposito(fechas.fecha, recibos, fechas.hoy);
  const calculado = await calcular(piezas, { anterior, pedido, recibos, fechas });
  const cambia =
    fechas.fecha !== anterior.fecha || calculado.totalDeRecibosCentavos !== anterior.totalDeRecibosCentavos;
  const { fechaDeReversa } = fechas;
  const hash = huellaDeCorreccion({ anterior, pedido, calculado, fechaDeReversa, recibos });
  return { anterior, calculado, fechaDeReversa, requiereOtraPersona: !cerrado && cambia, hash, motivo };
}
