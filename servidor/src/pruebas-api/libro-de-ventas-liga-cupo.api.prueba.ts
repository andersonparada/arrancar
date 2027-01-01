/** El cupo de registros sin guardar con solicitudes a la vez: la bandeja no deja tantear totales (CWE-799). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  filaDeEmitidos,
  listarEmitidos,
  registrarEmitidos,
  RUTA_DTE_EMITIDOS,
  subirEmitidos,
  xlsDeEmitidos,
} from './soporte/escenario-de-bandeja-de-ventas.js';
import { prepararFacturaDelDia, type EscenarioDelDia } from './ventas-del-dia.soporte.js';
import { conceptoDelMaiz } from './ventas-ligadas.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDelDia;

beforeAll(async () => {
  e = await prepararFacturaDelDia(entorno, 'ligacupo');
});

/** Cincuenta facturas a consumidor final, cada una por un total distinto: todas preguntan por las ventas del día. */
async function facturasPorContestar(): Promise<string[]> {
  const filas = Array.from({ length: 50 }, (_, i) =>
    filaDeEmitidos({
      ...{ 'Tipo de DTE (nombre)': 'FPEQ', 'ID del receptor': 'CF', 'IVA (monto de este impuesto)': '0' },
      'Gran Total (Moneda Original)': `${i + 1}.00`,
    }),
  );
  const subida = await subirEmitidos(e.dueno, xlsDeEmitidos(filas));
  expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
  const dtes = await listarEmitidos(e.dueno, `?loteId=${subida.cuerpo.lote.id}&limite=100`);
  const ids = dtes.map(({ id }) => id as string);
  await e.dueno.post(`${RUTA_DTE_EMITIDOS}/completar`, {
    ids,
    cambios: { conceptoDeIngresoId: await conceptoDelMaiz(e), destino: 'ninguno' },
  });
  return ids;
}

describe('varias tandas de la bandeja a la vez', () => {
  it('entre todas no pasan de 30 preguntas; las demás filas ni se procesan', async () => {
    await e.venta('10.00');
    const ids = await facturasPorContestar();
    const tandas = Array.from({ length: 5 }, (_, i) => ids.slice(i * 10, (i + 1) * 10));

    const respuestas = await Promise.all(tandas.map((tanda) => registrarEmitidos(e.dueno, tanda)));

    const codigos = respuestas.flatMap(({ cuerpo }) =>
      cuerpo.resultados.map((fila: { error?: { codigo: string } }) => fila.error?.codigo),
    );
    const cuantas = (codigo: string) => codigos.filter((uno) => uno === codigo).length;
    expect(cuantas('factura_de_venta_anotada'), JSON.stringify(codigos)).toBe(30);
    expect(cuantas('demasiados_registros_de_facturas')).toBe(20);
  });
});
