/** El candado de los respaldos: ligar contra anular, la carrera de tres personas y el orden con los demás candados. */
import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import { transaccionEnCurso } from '../modulos/core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararRespaldos, VENTAS_DE_GANADO, type Respaldos } from './soporte/escenario-de-respaldos-de-ganado.js';
import { reteniendo, ventaDeGanadoRetenida } from './soporte/filas-retenidas.js';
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

describe('la carrera de tres personas', () => {
  it('liga la venta sin factura, otra registra su factura y una tercera la liga a otra venta: se rechaza', async () => {
    const [a, b] = [await r.ventaDeGanado(), await r.ventaDeGanado()];
    const venta = await r.ventaAnotada();
    const fila = await ventaDeGanadoRetenida(a);
    try {
      const primera = r.ligar(a, venta.porCartera).then((respuesta) => respuesta);
      await fila.detenidas(1);
      const factura = await r.registrarSuFactura(venta.id);
      const tercera = r.ligar(b, factura).then((respuesta) => respuesta);
      await fila.detenidas(2);
      await fila.soltar();

      expect((await primera).estado).toBe(200);
      expect((await tercera).cuerpo.error?.codigo).toBe('documento_de_venta_ya_ligado');
    } finally {
      await fila.soltar();
    }
  });
});

describe('el orden de los candados y el aislamiento', () => {
  it('ligar no espera a quien está contabilizando', async () => {
    const ganado = await r.ventaDeGanado();
    const factura = await r.registrarSuFactura((await r.ventaAnotada()).id);
    const contabilizando = await reteniendo('select pg_advisory_xact_lock(hashtextextended($1::text, 0))', [
      `contabilidad.contabilizar:${r.e.cuenta.empresaId}`,
    ]);
    try {
      await r.ligada(ganado, factura);
    } finally {
      await contabilizando.soltar();
    }
  });

  it('la unidad de trabajo corre en read committed: con repeatable read el candado no protegería', async () => {
    const usuarioId = (await r.e.dueno.get('/api/sesion')).cuerpo.usuario.id as string;
    const operador = { ...r.e.cuenta, usuarioId, esSuperacceso: false };

    const filas = await enTransaccionSegura(operador, async () => {
      const { rows } = await transaccionEnCurso().execute(sql`show transaction_isolation`);
      return rows;
    });

    expect(filas).toEqual([{ transaction_isolation: 'read committed' }]);
  });
});
