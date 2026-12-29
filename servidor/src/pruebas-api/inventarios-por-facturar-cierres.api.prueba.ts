/**
 * «Me llegó» (ME-LLEGO, B3): ninguna orden sobre lo recibido sin factura cambia un mes cerrado. El reparto de una liga
 * descuenta devoluciones de fechas posteriores, así que anular una de ellas cambiaría el mes de la liga.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarVariable } from './soporte/escenario-de-ajustes.js';
import { deMes, revisar } from './soporte/escenario-de-cierre-mensual.js';
import { cerrarMes, reabrirMes } from './soporte/escenario-de-cierres.js';
import {
  anularDevolucion,
  desgloseDelMes,
  dia,
  historiaConLaEntradaAgotada,
  historiaDelHallazgo,
  kardexDelMes,
  loCerrado,
  MES,
  sacar,
} from './soporte/escenario-de-cierres-por-facturar.js';
import { entrada } from './soporte/escenario-de-kardex.js';
import { bien, EscenarioDeLigas, mal } from './soporte/escenario-de-ligas.js';

const entorno = usarEntornoApi();
let promedio: EscenarioDeLigas;
let peps: EscenarioDeLigas;

beforeAll(async () => {
  promedio = await EscenarioDeLigas.preparar(entorno, 'cierresfact');
  peps = await EscenarioDeLigas.preparar(entorno, 'cierresfactpeps');
  await bien(peps.propietario.post('/api/inventarios/metodo-de-costeo', { metodo: 'peps' }));
  const clave = 'inventarios.ajustes.aprobar_lo_propio';
  for (const l of [promedio, peps]) await fijarVariable(entorno, l.base, { clave, valor: true });
});

describe.each([
  ['promedio', () => promedio],
  ['PEPS', () => peps],
])('anular una devolución que un reparto de un mes cerrado ya descontó (%s)', (_metodo, escenario) => {
  it('se rechaza, dice qué hacer y el mes cerrado no cambia; reabierto, sí se anula', async () => {
    const l = escenario();
    const { articuloId, devolucionId, liga } = await historiaDelHallazgo(l);
    expect(liga.fecha).toBe(dia(20));
    await bien(cerrarMes(l.propietario, MES));
    const antes = await loCerrado(l, articuloId);
    expect(antes.foto).toMatchObject([{ cantidad: '10.0000', valor: '2650.00' }]);

    const mensaje = await mal(anularDevolucion(l, devolucionId), 'mes_cerrado');

    expect(mensaje).toContain('ya está cerrado en el inventario');
    expect(mensaje).toContain('Pida que lo reabran');
    expect(mensaje).toContain('anótela como una entrada nueva');
    expect(await loCerrado(l, articuloId)).toEqual(antes);

    await bien(reabrirMes(l.propietario, MES));
    await bien(anularDevolucion(l, devolucionId));
    expect((await kardexDelMes(l, articuloId)).at(-1)).toMatchObject({ saldoValor: '2537.50' });
  });
});

describe('anular una devolución que solo cambiaría a qué salidas fue un reparto de un mes cerrado (PEPS)', () => {
  it('se rechaza y el desglose no cambia; reabierto, sí se anula', async () => {
    const peps = await EscenarioDeLigas.preparar(entorno, 'cierresfactagotada');
    await bien(peps.propietario.post('/api/inventarios/metodo-de-costeo', { metodo: 'peps' }));
    await fijarVariable(entorno, peps.base, { clave: 'inventarios.ajustes.aprobar_lo_propio', valor: true });
    const { articuloId, devolucionId } = await historiaConLaEntradaAgotada(peps);
    await bien(cerrarMes(peps.propietario, MES));
    const antes = await loCerrado(peps, articuloId);
    expect(antes.desglose.map((f) => f.monto).sort()).toEqual(['-450.00', '-600.00']);

    await mal(anularDevolucion(peps, devolucionId), 'mes_cerrado');

    expect(await loCerrado(peps, articuloId)).toEqual(antes);
    await bien(reabrirMes(peps.propietario, MES));
    await bien(anularDevolucion(peps, devolucionId));
    expect((await desgloseDelMes(articuloId)).map((f) => f.monto)).toEqual(['-525.00', '-525.00']);
  });
});

describe('con el mes cerrado solo en Contabilidad', () => {
  /** Una entrada manual de 10 unidades, sin nada que ver con «Me llegó». */
  const entradaManual = (l: EscenarioDeLigas, articuloId: string, datos: { fecha: string; costoTotal: string }) =>
    entrada(l.propietario, {
      bodegaId: l.base.bodegaId,
      fecha: datos.fecha,
      renglones: [{ articuloId, cantidad: '10', costoTotal: datos.costoTotal }],
    });

  it('anular la devolución que descontó un reparto se rechaza; lo que no es «Me llegó» sigue igual', async () => {
    const l = await EscenarioDeLigas.preparar(entorno, 'cierresfactconta', ['contabilidad']);
    await fijarElInicioDeLaEmpresa(l.base.cuenta, MES);
    const inicio = { fecha: MES, caso: 'desde_la_carga', mascara: '9.9.99.99' };
    await bien(l.propietario.put('/api/contabilidad/inicio', inicio));
    const { articuloId, devolucionId } = await historiaDelHallazgo(l);
    const otro = await l.articulo();
    await bien(entradaManual(l, otro, { fecha: dia(1), costoTotal: '100.00' }));
    await bien(sacar(l, l.base, { articuloId: otro, cantidad: '5', fecha: dia(3) }));
    const [ejercicio, mes] = [Number(MES.slice(0, 4)), Number(MES.slice(5, 7))];
    const { huella } = await revisar(l.propietario, mes, ejercicio);
    await bien(l.propietario.post(`${deMes(mes, ejercicio)}/cerrar`, { huella, motivo: 'Falta la partida' }));
    const antes = await kardexDelMes(l, articuloId);

    const mensaje = await mal(anularDevolucion(l, devolucionId), 'mes_cerrado');

    expect(mensaje).toContain('ya está cerrado en Contabilidad');
    expect(mensaje).toContain('Pida al contador que lo reabra');
    expect(await kardexDelMes(l, articuloId)).toEqual(antes);
    // Sin guardia: una entrada manual con fecha atrasada sigue recalculando la salida, como antes.
    await bien(entradaManual(l, otro, { fecha: dia(2), costoTotal: '300.00' }));
    expect((await kardexDelMes(l, otro)).at(-1)).toMatchObject({ saldoValor: '300.00' });
  });
});
