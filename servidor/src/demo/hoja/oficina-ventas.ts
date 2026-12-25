/** Las cifras del minuto de las ventas de A: la partida que sale sola, las del contador y el auxiliar de Clientes. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import { codigoDe } from '../oficina/nomenclatura.js';
import type { PlanDeLaOficina } from '../oficina/plan.js';

const PARTIDAS = '/api/contabilidad/partidas';

export interface VentasDeA {
  /** Cuántas partidas de «Venta con factura» hay en el último mes. */
  automaticas: number;
  /** La de mayor monto. */
  mayor: { cliente: string; lineas: { cuenta: string; lado: 'debe' | 'haber'; monto: number }[] };
  /** Las glosas de las que escribe el contador, en el orden en que se hacen. */
  aMano: string[];
  clientes: { nombre: string; debe: number }[];
  saldo: number;
}

interface Partida {
  id: string;
  glosa: string;
  total: string;
}

interface Linea {
  cuentaNombre: string;
  debe: string;
  haber: string;
  terceroNombre: string | null;
}

interface Rango {
  desde: string;
  hasta: string;
}

async function buscar(cliente: ClienteDeDemo, { desde, hasta }: Rango, texto: string): Promise<Partida[]> {
  const consulta = new URLSearchParams({ desde, hasta, texto });
  const { elementos } = await cliente.get<{ elementos: Partida[] }>(`${PARTIDAS}?${consulta.toString()}`);
  return elementos;
}

async function detalleDe(cliente: ClienteDeDemo, { id }: Partida): Promise<VentasDeA['mayor']> {
  const { lineas } = await cliente.get<{ lineas: Linea[] }>(`${PARTIDAS}/${id}`);
  return {
    cliente: lineas.find(({ terceroNombre }) => terceroNombre !== null)!.terceroNombre!,
    lineas: lineas.map(({ cuentaNombre, debe, haber }) => {
      const lado = aCentavos(debe) > 0 ? ('debe' as const) : ('haber' as const);
      return { cuenta: cuentaNombre, lado, monto: aCentavos(lado === 'debe' ? debe : haber) };
    }),
  };
}

async function auxiliarDeClientes(cliente: ClienteDeDemo, { desde, hasta }: Rango) {
  const cuentas = await cliente.get<{ id: string; codigo: string }[]>('/api/contabilidad/cuentas');
  const cuentaId = cuentas.find(({ codigo }) => codigo === codigoDe('Clientes'))!.id;
  const reporte = await cliente.get<{
    terceros: { nombre: string; saldoFinal: string }[];
    saldoDelMayor: string;
  }>(`/api/contabilidad/reportes/auxiliar-por-tercero?desde=${desde}&hasta=${hasta}&cuentaId=${cuentaId}`);
  const clientes = reporte.terceros.map(({ nombre, saldoFinal }) => ({ nombre, debe: aCentavos(saldoFinal) }));
  return { clientes: clientes.sort((a, b) => b.debe - a.debe), saldo: aCentavos(reporte.saldoDelMayor) };
}

export async function ventasDeA(cliente: ClienteDeDemo, plan: PlanDeLaOficina): Promise<VentasDeA> {
  const ultimo = plan.meses[plan.meses.length - 1]!;
  const automaticas = await buscar(cliente, ultimo, 'Venta con factura');
  const [mayor] = [...automaticas].sort((a, b) => aCentavos(b.total) - aCentavos(a.total));
  // Con el mes a secas saldrían también las compras, que llevan el mes en el número de su factura.
  const aMano = (await buscar(cliente, ultimo, `de ${ultimo.mes}`)).map(({ glosa }) => glosa);
  return {
    automaticas: automaticas.length,
    mayor: await detalleDe(cliente, mayor!),
    aMano: aMano.sort((a, b) => b.localeCompare(a, 'es')),
    ...(await auxiliarDeClientes(cliente, ultimo)),
  };
}
