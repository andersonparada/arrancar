/** La comprobación de la carnicería: existencias, costos, mermas, por cobrar, por pagar, banco y cierre. Solo lee. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { Diferencias, sumar } from '../comparar.js';
import { saldosPorDia } from '../cuadres.js';
import * as leer from '../lecturas.js';
import { lotesAnotados } from '../lotes-anotados.js';
import { enPaso } from '../paso.js';
import { clientesDeLaCuenta, condicionesDeCreditoDe } from './configuracion.js';
import { costoDeLaCanal, EMPRESA_DE_LA_CARNICERIA, FALTA_EN_EL_CONTEO } from './datos.js';
import { cifrasDeLaCarniceria, type CifrasDeLaCarniceria } from './dinero.js';
import { planDeLaCarniceria, type PlanDeLaCarniceria } from './plan.js';

/** Lo que cuesta cada cosa de un despiece de res (caso A) y de uno de cerdo (caso G), con los precios del ejemplo. */
export const COSTOS_DEL_DESPIECE = {
  res: {
    ...{ LOMO: '1496.69', PRIMERA: '3059.89', MOLIDA: '2483.39', COSTILLA: '1064.31' },
    ...{ HUESO: '455.36', SEBO: '80.36' },
  },
  cerdo: { 'CARNE-CERDO': '1844.64', TOCINO: '326.07', HUESO: '139.29' },
} as const;
/** Los del tocino de ese cerdo hecho chicharrón y manteca, que se anota en vivo. */
export const COSTOS_DEL_CHICHARRON = { CHICHARRON: '237.14', MANTECA: '88.93' } as const;
/** Lo que se separa como merma normal y lo que queda como faltante en el segundo conteo (caso I), en libras. */
export const MERMA_DEL_CONTEO = { merma_normal: -2.36, sin_causa_exceptuada: -0.14 } as const;

/** Y en el conteo que se hace en vivo: el 2 % de las 30 libras vendidas desde el anterior. */
export const MERMA_EN_VIVO = { merma_normal: -0.6, sin_causa_exceptuada: -0.4 } as const;

interface Contexto {
  dueno: ClienteDeDemo;
  plan: PlanDeLaCarniceria;
  cifras: CifrasDeLaCarniceria;
  d: Diferencias;
}

async function comprobarCostos({ dueno, d }: Contexto): Promise<void> {
  const lotes = await lotesAnotados(dueno);
  d.exigir(`hay ${lotes.length} despieces y no 3`, lotes.length === 3);
  for (const [i, clave] of (['res', 'res', 'cerdo'] as const).entries()) {
    const costos = lotes[i]?.costos ?? {};
    d.monto(`costo del despiece ${i + 1}`, sumar(Object.values(costos)), costoDeLaCanal(clave));
    for (const [codigo, costo] of Object.entries(COSTOS_DEL_DESPIECE[clave])) {
      d.monto(`costo de ${codigo} del despiece ${i + 1}`, aCentavos(costos[codigo] ?? '0'), aCentavos(costo));
    }
  }
  const { lotes: pendientes = [] } = await dueno.get<{ lotes?: unknown[] }>('/api/produccion/costos');
  d.exigir('hay costos por poner al día', pendientes.length === 0);
}

interface Ajuste {
  id: string;
  estado: string;
}

interface FichaDeAjuste {
  lineas: { causa: string; cantidad: string }[];
}

async function comprobarLaMerma({ dueno, d }: Contexto): Promise<void> {
  const ajustes = await dueno.get<Ajuste[]>('/api/inventarios/ajustes');
  d.exigir('no hay un solo ajuste aprobado, el del segundo conteo', ajustes.map((a) => a.estado).join() === 'aprobado');
  const { lineas = [] } = ajustes[0] ? await dueno.get<FichaDeAjuste>(`/api/inventarios/ajustes/${ajustes[0].id}`) : {};
  const separado = Object.fromEntries(lineas.map(({ causa, cantidad }) => [causa, Number(cantidad)]));
  for (const [causa, cantidad] of Object.entries(MERMA_DEL_CONTEO)) {
    d.exigir(`el conteo de vitrina no separó ${cantidad} lb como ${causa}`, separado[causa] === cantidad);
  }
  d.exigir(
    'la merma y el faltante no suman lo que faltó',
    Math.abs(MERMA_DEL_CONTEO.merma_normal + MERMA_DEL_CONTEO.sin_causa_exceptuada + FALTA_EN_EL_CONTEO) < 1e-9,
  );
}

async function comprobarInventario({ dueno, plan, cifras, d }: Contexto): Promise<void> {
  const cuadre = await dueno.get<{ filas: unknown[] }>('/api/inventarios/reportes/cuadre-del-kardex');
  d.exigir('el cuadre del kardex tiene diferencias', cuadre.filas.length === 0);
  const filas = await leer.existencias(dueno, plan.dia);
  for (const [codigo, esperada] of Object.entries(cifras.existencias)) {
    const cantidad = Number(filas.find((fila) => fila.celdas.codigo === codigo)?.celdas.cantidad ?? '0');
    d.exigir(`la existencia de ${codigo} es ${cantidad} y no ${esperada}`, cantidad === esperada);
  }
  const { lineas } = await dueno.get<{ lineas: unknown[] }>('/api/cuentas-por-cobrar/por-descargar');
  d.exigir('hay producto por descargar', lineas.length === 0);
}

async function comprobarDinero({ dueno, plan, cifras, d }: Contexto): Promise<void> {
  const cartera = await leer.porCobrar(dueno, plan.dia);
  d.monto('por cobrar (antigüedad)', sumar(cartera.antiguedad), cifras.porCobrar);
  d.monto('por cobrar (saldos por cliente)', sumar(cartera.porCliente), cifras.porCobrar);
  d.monto('por pagar', aCentavos(await leer.porPagar(dueno, plan.dia)), cifras.porPagar);
  const contado = await leer.contadoDelPeriodo(dueno, plan.fechaDeInicio, plan.dia);
  const banco = sumar(await leer.saldoEnLibros(dueno, plan.dia));
  d.monto('banco más dinero guardado', banco + aCentavos(contado.porDepositar), cifras.bancoMasGuardado);
  const saldos = saldosPorDia(await leer.movimientos(dueno));
  d.exigir('el banco queda en negativo en alguna fecha', Math.min(...saldos) >= 0);
}

async function comprobarLosLimites({ dueno, d }: Contexto): Promise<void> {
  for (const { id, nombre } of await clientesDeLaCuenta(dueno)) {
    const { limiteDeCredito } = await dueno.get<{ limiteDeCredito: string | null }>(condicionesDeCreditoDe(id));
    d.exigir(`a ${nombre} se le puede fiar sin tope`, limiteDeCredito !== null);
  }
}

async function comprobarElCierre({ dueno, plan, d }: Contexto): Promise<void> {
  const cierres = await dueno.get<unknown>('/api/inventarios/cierres');
  d.exigir('el mes anterior no quedó cerrado', JSON.stringify(cierres).includes(plan.fechaDeInicio));
}

/** @returns lo que no coincide, con su cifra. */
export async function comprobarCarniceria(dueno: ClienteDeDemo, calendario: CalendarioDeLaDemo): Promise<string[]> {
  const plan = planDeLaCarniceria(calendario);
  const d = new Diferencias(EMPRESA_DE_LA_CARNICERIA);
  const contexto = { dueno, plan, cifras: cifrasDeLaCarniceria(plan), d };
  const revisiones = [
    ...[comprobarCostos, comprobarLaMerma, comprobarInventario],
    ...[comprobarDinero, comprobarLosLimites, comprobarElCierre],
  ];
  for (const revisar of revisiones) {
    await enPaso(EMPRESA_DE_LA_CARNICERIA, revisar.name, () => revisar(contexto));
  }
  return d.lista;
}
