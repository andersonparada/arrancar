/** La comprobación de la quesería: existencias, costos, por cobrar, por pagar, banco y el mes cerrado. Solo lee. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { Diferencias, sumar } from '../comparar.js';
import { entrarEn } from '../comunes.js';
import { saldosPorDia } from '../cuadres.js';
import * as leer from '../lecturas.js';
import { enPaso } from '../paso.js';
import { CASO_F, EMPRESA_DE_LA_QUESERIA, LECHE_POR_LOTE } from './datos.js';
import { cifrasDeLaQueseria, type CifrasDeLaQueseria } from './dinero.js';
import { tinasAnotadas } from './lecturas.js';
import { planDeLaQueseria, type PlanDeLaQueseria } from './plan.js';

/** Lo que cuesta cada cosa de una tina que rinde como el caso F. */
export const COSTOS_DEL_CASO_F = { QUESO: '300.99', CREMA: '62.41', SUERO: '16.60' } as const;
/** Los de la tina anotada en vivo cuando llega el flete de Q30.00. */
export const COSTOS_CON_FLETE = { QUESO: '325.84', CREMA: '67.56', SUERO: '16.60' } as const;

interface Contexto {
  duena: ClienteDeDemo;
  plan: PlanDeLaQueseria;
  cifras: CifrasDeLaQueseria;
  d: Diferencias;
}

async function comprobarCostos({ duena, plan, d }: Contexto): Promise<void> {
  const tinas = await tinasAnotadas(duena);
  d.monto('tinas anotadas (en centavos, una por tina)', tinas.length, plan.tinas.length);
  for (const [i, { fecha, costos }] of tinas.entries()) {
    d.monto(`costo de la tina del ${fecha}`, sumar(Object.values(costos)), LECHE_POR_LOTE);
    if (plan.tinas[i]?.rendimiento !== CASO_F) continue;
    for (const [codigo, costo] of Object.entries(COSTOS_DEL_CASO_F)) {
      d.monto(`costo de ${codigo} del ${fecha}`, aCentavos(costos[codigo as 'QUESO']), aCentavos(costo));
    }
  }
  const { lotes = [] } = await duena.get<{ lotes?: unknown[] }>('/api/produccion/costos');
  d.exigir('hay costos por poner al día', lotes.length === 0);
}

async function comprobarInventario({ duena, plan, cifras, d }: Contexto): Promise<void> {
  const cuadre = await duena.get<{ filas: unknown[] }>('/api/inventarios/reportes/cuadre-del-kardex');
  d.exigir('el cuadre del kardex tiene diferencias', cuadre.filas.length === 0);
  const filas = await leer.existencias(duena, plan.dia);
  for (const [codigo, esperada] of Object.entries(cifras.existencias)) {
    const cantidad = Number(filas.find((fila) => fila.celdas.codigo === codigo)?.celdas.cantidad ?? '0');
    d.exigir(`la existencia de ${codigo} es ${cantidad} y no ${esperada}`, cantidad === esperada);
  }
  const { lineas } = await duena.get<{ lineas: unknown[] }>('/api/cuentas-por-cobrar/por-descargar');
  d.exigir('hay producto por descargar', lineas.length === 0);
}

async function comprobarDinero({ duena, plan, cifras, d }: Contexto): Promise<void> {
  const cartera = await leer.porCobrar(duena, plan.dia);
  d.monto('por cobrar (antigüedad)', sumar(cartera.antiguedad), cifras.porCobrar);
  d.monto('por cobrar (saldos por cliente)', sumar(cartera.porCliente), cifras.porCobrar);
  d.monto('por pagar', aCentavos(await leer.porPagar(duena, plan.dia)), cifras.porPagar);
  const contado = await leer.contadoDelPeriodo(duena, plan.fechaDeInicio, plan.dia);
  const banco = sumar(await leer.saldoEnLibros(duena, plan.dia));
  d.monto('banco más dinero guardado', banco + aCentavos(contado.porDepositar), cifras.bancoMasGuardado);
  const saldos = saldosPorDia(await leer.movimientos(duena));
  d.exigir('el banco queda en negativo en alguna fecha', Math.min(...saldos) >= 0);
}

async function comprobarElCierre({ duena, plan, d }: Contexto): Promise<void> {
  const cierres = await duena.get<unknown>('/api/inventarios/cierres');
  d.exigir('el mes anterior no quedó cerrado', JSON.stringify(cierres).includes(plan.fechaDeInicio));
}

/** @returns lo que no coincide, con su cifra. */
export async function comprobarQueseria(duena: ClienteDeDemo, calendario: CalendarioDeLaDemo): Promise<string[]> {
  const plan = planDeLaQueseria(calendario);
  const d = new Diferencias(EMPRESA_DE_LA_QUESERIA);
  const contexto = { duena, plan, cifras: cifrasDeLaQueseria(plan), d };
  // Con la carnicería en la misma cuenta, la dueña puede venir de la otra empresa.
  await entrarEn(duena, EMPRESA_DE_LA_QUESERIA);
  const revisiones = [comprobarCostos, comprobarInventario, comprobarDinero, comprobarElCierre];
  for (const revisar of revisiones) {
    await enPaso(EMPRESA_DE_LA_QUESERIA, revisar.name, () => revisar(contexto));
  }
  return d.lista;
}
