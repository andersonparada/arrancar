/** Las partidas que se escriben a mano porque las ventas todavía no generan la suya (H2). */
import type { Libros } from './empresa.js';
import { q } from '../comunes.js';
import { IMPUESTOS_DE_A, IMPUESTOS_DE_B, ISR_ANUAL_DE_B } from './datos.js';
import { codigoDe } from './nomenclatura.js';
import type { MesDeLaOficina } from './plan.js';

const RUTA = '/api/contabilidad/partidas';

interface Linea {
  cuenta: string;
  debe?: number;
  haber?: number;
  terceroId?: string;
}

interface Partida {
  fecha: string;
  glosa: string;
  lineas: Linea[];
}

async function asentar({ contadora }: Libros, { fecha, glosa, lineas }: Partida): Promise<void> {
  const cuentas = await contadora.get<{ id: string; codigo: string }[]>('/api/contabilidad/cuentas');
  const idDe = (nombre: string) => cuentas.find(({ codigo }) => codigo === codigoDe(nombre))!.id;
  const { id } = await contadora.post<{ id: string }>(RUTA, {
    ...{ tipo: 'diario', fecha, glosa, referenciaDeRespaldo: `Libro de ventas de ${fecha.slice(0, 7)}` },
    lineas: lineas.map(({ cuenta, debe = 0, haber = 0, terceroId }) => ({
      ...{ cuentaId: idDe(cuenta), debe: q(debe), haber: q(haber), terceroId: terceroId ?? null },
    })),
  });
  await contadora.post(`${RUTA}/${id}/contabilizar`, {});
}

const liquidacionDelIva = (debito: number, credito: number): Linea[] => [
  { cuenta: 'IVA débito fiscal', debe: debito },
  { cuenta: 'IVA crédito fiscal', haber: credito },
  { cuenta: 'IVA por pagar', haber: debito - credito },
];

const provisionDelIsr = (monto: number): Linea[] => [
  { cuenta: 'Gasto de ISR', debe: monto },
  { cuenta: 'ISR por pagar', haber: monto },
];

/** Una línea de Clientes por cliente, con su tercero y lo que se le facturó. */
async function lineasDeClientes({ contadora, clientes, empresa }: Libros): Promise<Linea[]> {
  const terceros = await contadora.get<{ id: string; razonSocial: string }[]>('/api/terceros?papel=cliente');
  return clientes.map(({ nombre }, i) => ({
    ...{ cuenta: 'Clientes', debe: empresa.ventas[i]! },
    terceroId: terceros.find(({ razonSocial }) => razonSocial === nombre)!.id,
  }));
}

/** Las tres de A: ventas del mes, liquidación del IVA e ISR, con fecha del último día del mes. */
export async function partidasDeA(libros: Libros, { mes, hasta: fecha }: MesDeLaOficina): Promise<void> {
  const { ventas, debito, credito, isr } = IMPUESTOS_DE_A;
  await asentar(libros, {
    ...{ fecha, glosa: `Ventas de ${mes}` },
    lineas: [
      ...(await lineasDeClientes(libros)),
      { cuenta: 'Ventas', haber: ventas },
      { cuenta: 'IVA débito fiscal', haber: debito },
    ],
  });
  const liquidacion = { fecha, glosa: `Liquidación del IVA de ${mes}` };
  await asentar(libros, { ...liquidacion, lineas: liquidacionDelIva(debito, credito) });
  await asentar(libros, { fecha, glosa: `ISR de ${mes}`, lineas: provisionDelIsr(isr) });
}

/** B, sobre utilidades: ventas e IVA de cada mes y, en el último, la provisión del ISR del año. */
export async function partidasDeB(libros: Libros, { mes, hasta: fecha, esUltimo }: MesDeLaOficina): Promise<void> {
  const { ventas, debito, credito } = IMPUESTOS_DE_B;
  await asentar(libros, {
    ...{ fecha, glosa: `Ventas de ${mes}` },
    lineas: [
      ...(await lineasDeClientes(libros)),
      { cuenta: 'Ventas', haber: ventas },
      { cuenta: 'IVA débito fiscal', haber: debito },
    ],
  });
  const liquidacion = { fecha, glosa: `Liquidación del IVA de ${mes}` };
  await asentar(libros, { ...liquidacion, lineas: liquidacionDelIva(debito, credito) });
  if (!esUltimo) return;
  await asentar(libros, { fecha, glosa: 'Provisión del ISR del año', lineas: provisionDelIsr(ISR_ANUAL_DE_B) });
}
