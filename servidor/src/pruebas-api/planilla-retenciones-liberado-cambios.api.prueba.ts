/** PL-EMB-1, paso 6b (§43.16 G): lo que pasa entre autorizar una liberación y pagarla. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario, sinDisparador } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { codigoDe } from './planilla-embargos-reintegro.soporte.js';
import { lineaEnLaLista } from './planilla-embargos-liberacion.soporte.js';
import { anularLaDeDelante, pagarLoLiberado, prepararLiberada } from './planilla-retenciones-liberado.soporte.js';

const entorno = usarEntornoApi();
let base: Awaited<ReturnType<typeof prepararLiberada>>;

beforeAll(async () => {
  base = await prepararLiberada(entorno, 'Cambios tras liberar');
});

const receptor = (nombre: string) =>
  sinDisparador('planilla.ordenes_de_embargo', 'all', () =>
    comoPropietario(`update planilla.ordenes_de_embargo set receptor_ordenado = $2 where descuento_id = $1`, [
      base.embargoId,
      nombre,
    ]),
  );

const liberadaDe = async () => (await lineaEnLaLista(base.x, base.linea.id)).liberada.monto as string;

describe('entre autorizar y pagar', () => {
  it('cambia el receptor: la liberación deja de servir, y vuelve a servir si vuelve a ser el visto', async () => {
    const [{ receptor_ordenado: visto }] = (await comoPropietario<{ receptor_ordenado: string }>(
      'select receptor_ordenado from planilla.ordenes_de_embargo where descuento_id = $1',
      [base.embargoId],
    )) as [{ receptor_ordenado: string }];
    await receptor('Otro Receptor 99');

    expect(await liberadaDe()).toBe('0.00');
    expect(codigoDe(await pagarLoLiberado(base, base.x))).toBe('liberacion_ya_no_sirve');

    await receptor(visto);
    expect(await liberadaDe()).toBe(base.linea.monto);
  });

  it('una orden de no pagar posterior lo detiene: solo sale con una resolución recibida después', async () => {
    const noPagar = await registrarLevantamiento(base.x, base.embargoId, {
      tipo: 'no_pagar',
      destinoDeLoRetenido: null,
      firmeza: null,
    });
    expect(await liberadaDe()).toBe(base.linea.monto);
    const resolucion = 'planilla.resoluciones_de_embargos';
    await sinDisparador(resolucion, 'all', () =>
      comoPropietario(`update ${resolucion} set recibida_el = recibida_el + 1 where id = $1`, [noPagar]),
    );

    expect(await liberadaDe()).toBe('0.00');
    await sinDisparador(resolucion, 'all', () => comoPropietario(`delete from ${resolucion} where id = $1`, [noPagar]));
  });

  it('llega una orden que la resolución no nombra: lo autorizado ya no se entrega', async () => {
    await crearDescuento(
      base.x,
      embargoDe(base.escenario, {
        expediente: '01234-2026-00088',
        fechaDeNotificacion: '2026-01-15',
        cuota: '100000.00',
      }),
    );

    expect(await liberadaDe()).toBe('0.00');
    expect(codigoDe(await pagarLoLiberado(base, base.x))).toBe('liberacion_ya_no_sirve');
  });
});

describe('la disputa que desaparece después de autorizar', () => {
  it('el dinero pasa a lo que se paga sin liberación, y el pago lo explica', async () => {
    const otra = await prepararLiberada(entorno, 'La disputa se va');
    await anularLaDeDelante(otra);

    const linea = await lineaEnLaLista(otra.x, otra.linea.id);
    expect(linea).toMatchObject({ enDisputa: '0.00', liberada: { monto: '0.00' } });
    expect(linea.sinDisputa.monto).toBe(otra.linea.monto);
    const pedido = await pagarLoLiberado(otra, otra.x);
    expect(codigoDe(pedido)).toBe('ya_no_esta_en_disputa');
    expect((pedido.cuerpo as { error: { mensaje: string } }).error.mensaje).toContain('sin liberación');
  });
});
