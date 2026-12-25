/** Cada factura del Libro de ventas tiene su partida, una sola, y ninguna partida escrita a mano mueve Clientes. */
import type { Control } from './comprobar-contabilidad.js';
import type { EmpresaDeLaOficina } from './datos.js';
import { codigoDe } from './nomenclatura.js';
import type { PlanDeLaOficina } from './plan.js';

const PARTIDAS = '/api/contabilidad/partidas';

interface Partida {
  estado: string;
  glosa: string;
  origenModulo: string | null;
}

interface Pagina<Elemento> {
  elementos: Elemento[];
  total: number;
}

async function comprobarCadaFactura(control: Control, plan: PlanDeLaOficina, facturas: number): Promise<void> {
  const { cliente, diferencias } = control;
  const documentos = await cliente.get<Pagina<{ id: string; numero: string }>>(
    '/api/libro-de-ventas/documentos?limite=200',
  );
  const esperadas = facturas * plan.meses.length;
  diferencias.exigir(
    `hay ${documentos.total} facturas de venta y se esperaban ${esperadas}`,
    documentos.total === esperadas,
  );
  for (const { id, numero } of documentos.elementos) {
    const origen = `origenModulo=libro-de-ventas.documentos&origenDocumentoId=${id}`;
    const { elementos } = await cliente.get<Pagina<Partida>>(`${PARTIDAS}?${origen}`);
    const unaSola = elementos.length === 1 && elementos[0]!.estado === 'contabilizada';
    diferencias.exigir(
      `la factura ${numero} tiene ${elementos.length} partidas y se esperaba una contabilizada`,
      unaSola,
    );
  }
}

async function comprobarClientesSinPartidasAMano({ cliente, diferencias }: Control): Promise<void> {
  const cuentas = await cliente.get<{ id: string; codigo: string }[]>('/api/contabilidad/cuentas');
  const cuentaId = cuentas.find(({ codigo }) => codigo === codigoDe('Clientes'))!.id;
  const { elementos, total } = await cliente.get<Pagina<Partida>>(`${PARTIDAS}?cuentaId=${cuentaId}&limite=200`);
  diferencias.exigir('hay más partidas de Clientes de las que se revisan', total === elementos.length);
  const aMano = elementos.filter(({ origenModulo }) => origenModulo === null).map(({ glosa }) => glosa);
  diferencias.exigir(`partidas a mano que mueven Clientes: ${aMano.join(', ')}`, aMano.length === 0);
}

export async function comprobarPartidasDeVentas(
  control: Control,
  plan: PlanDeLaOficina,
  { ventas }: EmpresaDeLaOficina,
): Promise<void> {
  await comprobarCadaFactura(control, plan, ventas.length);
  await comprobarClientesSinPartidasAMano(control);
}
