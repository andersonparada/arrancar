/** El candado de los respaldos: ligar contra anular la venta de ganado y contra anular la factura. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararRespaldos, VENTAS_DE_GANADO, type Respaldos } from './soporte/escenario-de-respaldos-de-ganado.js';
import { ventaDeGanadoRetenida } from './soporte/filas-retenidas.js';
import { anularFactura } from './ventas-ligadas.soporte.js';

const entorno = usarEntornoApi();
let r: Respaldos;

beforeAll(async () => {
  r = await prepararRespaldos(entorno, 'ganrespaldosalavez');
});

type Solicitud = () => PromiseLike<{ estado: number; cuerpo: any }>;

/** Detiene la primera en la fila de la venta de ganado, lanza la segunda y suelta cuando las dos esperan. */
async function cruzar(ventaId: string, primera: Solicitud, segunda: Solicitud) {
  const fila = await ventaDeGanadoRetenida(ventaId);
  try {
    const uno = primera().then((respuesta) => respuesta);
    await fila.detenidas(1);
    const dos = segunda().then((respuesta) => respuesta);
    await fila.detenidas(2);
    await fila.soltar();
    return await Promise.all([uno, dos]);
  } finally {
    await fila.soltar();
  }
}

const anular = (ganado: string) => () =>
  r.e.cuenta.propietario.post(`${VENTAS_DE_GANADO}/${ganado}/anulacion`, { motivo: 'Registrada por error' });

const ficha = async (ganado: string) => (await r.e.cuenta.propietario.get(`${VENTAS_DE_GANADO}/${ganado}`)).cuerpo;

describe('ligar y anular la venta de ganado a la vez', () => {
  it('anulando primero, la liga no la devuelve a vigente', async () => {
    const ganado = await r.ventaDeGanado();
    const factura = await r.registrarSuFactura((await r.ventaAnotada()).id);

    const [anulada, ligada] = await cruzar(ganado, anular(ganado), () => r.ligar(ganado, factura));

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).not.toBe(200);
    expect(await ficha(ganado)).toMatchObject({ estado: 'anulado', documentoDeVentaId: null });
  });

  it('ligando primero, la anulación no borra la liga sin rastro', async () => {
    const ganado = await r.ventaDeGanado();
    const factura = await r.registrarSuFactura((await r.ventaAnotada()).id);

    const [ligada, anulada] = await cruzar(ganado, () => r.ligar(ganado, factura), anular(ganado));

    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(200);
    expect(anulada.cuerpo.error?.codigo, JSON.stringify(anulada.cuerpo)).toBe('venta_con_documento_ligado');
    expect(await ficha(ganado)).toMatchObject({ estado: 'vigente' });
  });
});

describe('ligar mientras se anula la factura', () => {
  it('la anulación espera a la liga y la venta queda marcada', async () => {
    const ganado = await r.ventaDeGanado();
    const factura = await r.facturaDelDia([await r.ventaAnotada(), await r.ventaAnotada()]);

    const respuestas = await cruzar(
      ganado,
      () => r.ligar(ganado, factura),
      () => anularFactura(r.e, factura.id),
    );

    expect(respuestas.map((respuesta) => respuesta.estado)).toEqual([200, 200]);
    expect(await ficha(ganado)).toMatchObject({ documentoAnulado: true });
  });
});
