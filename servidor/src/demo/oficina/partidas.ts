/** Las partidas que sí escribe el contador: la liquidación del IVA y el ISR. Las ventas se asientan solas. */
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
}

interface Partida {
  fecha: string;
  glosa: string;
  respaldo: string;
  lineas: Linea[];
}

async function asentar({ contadora }: Libros, { fecha, glosa, respaldo, lineas }: Partida): Promise<void> {
  const cuentas = await contadora.get<{ id: string; codigo: string }[]>('/api/contabilidad/cuentas');
  const idDe = (nombre: string) => cuentas.find(({ codigo }) => codigo === codigoDe(nombre))!.id;
  const { id } = await contadora.post<{ id: string }>(RUTA, {
    ...{ tipo: 'diario', fecha, glosa, referenciaDeRespaldo: respaldo },
    lineas: lineas.map(({ cuenta, debe = 0, haber = 0 }) => ({
      ...{ cuentaId: idDe(cuenta), debe: q(debe), haber: q(haber), terceroId: null },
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

function liquidarElIva(
  libros: Libros,
  { mes, hasta: fecha }: MesDeLaOficina,
  { debito, credito }: { debito: number; credito: number },
): Promise<void> {
  return asentar(libros, {
    ...{ fecha, glosa: `Liquidación del IVA de ${mes}` },
    respaldo: `Libros de compras y ventas de ${mes} (SAT-2237)`,
    lineas: liquidacionDelIva(debito, credito),
  });
}

/** Las dos de A, con fecha del último día del mes. */
export async function partidasDeA(libros: Libros, mes: MesDeLaOficina): Promise<void> {
  await liquidarElIva(libros, mes, IMPUESTOS_DE_A);
  await asentar(libros, {
    ...{ fecha: mes.hasta, glosa: `ISR de ${mes.mes}` },
    respaldo: `Datos para el ISR mensual de ${mes.mes}`,
    lineas: provisionDelIsr(IMPUESTOS_DE_A.isr),
  });
}

/** B, sobre utilidades: el IVA de cada mes y, en el último, la provisión del ISR del año. */
export async function partidasDeB(libros: Libros, mes: MesDeLaOficina): Promise<void> {
  await liquidarElIva(libros, mes, IMPUESTOS_DE_B);
  if (!mes.esUltimo) return;
  await asentar(libros, {
    ...{ fecha: mes.hasta, glosa: 'Provisión del ISR del año' },
    respaldo: `Cálculo del ISR anual ${mes.mes.slice(0, 4)}`,
    lineas: provisionDelIsr(ISR_ANUAL_DE_B),
  });
}
