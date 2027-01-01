/** INV-MERMA: los casos en que no se separa nada, y el acta que llega con el mes ya cerrado. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, aprobarAjuste } from './soporte/escenario-de-ajustes.js';
import { cerrarMes, revisarMes } from './soporte/escenario-de-cierres.js';
import { prepararConteos, type EscenarioDeConteosApi } from './soporte/escenario-de-conteos.js';
import {
  contarYCerrarCaso,
  dictaminarCaso,
  prepararCasoDeMerma,
  MERMAS,
  type CasoDeMerma,
} from './soporte/escenario-de-mermas.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let c: EscenarioDeConteosApi;

beforeAll(async () => {
  c = await prepararConteos(entorno, 'mermacasos');
});

const dueno = () => c.e.cuenta.propietario;

async function venderYContar(caso: CasoDeMerma, contado: string, fecha = '2026-03-10') {
  await mediador.enviar(await operadorDeLaCuenta(c.e.cuenta), 'inventarios.registrar_salida_por_venta', {
    origen: { modulo: 'cuentas-por-cobrar', documentoId: crypto.randomUUID() },
    bodegaId: caso.bodegaId,
    fecha: '2026-03-08',
    renglones: [{ articuloId: caso.articuloId, cantidad: '100' }],
  });
  await contarYCerrarCaso(c, caso, { contado, fecha });
}

const porAprobar = async ({ bodegaId }: CasoDeMerma) =>
  (await dueno().get(`${AJUSTES}?bodegaId=${bodegaId}&estado=por_aprobar`)).cuerpo;

describe('merma normal: casos límite', () => {
  it('un porcentaje de control no separa cuando hace falta el dictamen', async () => {
    const caso = await prepararCasoDeMerma(c, { esPerecedero: true });
    await dictaminarCaso(c, caso, { respaldo: 'control' });
    await venderYContar(caso, '99');

    const [ajuste] = await porAprobar(caso);
    expect(ajuste.mermas).toMatchObject([{ sinMermaPor: 'falta_dictamen' }]);
    expect(ajuste.lineas).toMatchObject([{ cantidad: '-1.0000', causa: 'sin_causa_exceptuada' }]);
  });

  it('dice que el dictamen venció antes del conteo', async () => {
    const caso = await prepararCasoDeMerma(c, { esPerecedero: true });
    await dictaminarCaso(c, caso, { valeHasta: '2026-03-07' });
    await venderYContar(caso, '99');

    const [ajuste] = await porAprobar(caso);
    expect(ajuste.mermas).toMatchObject([{ sinMermaPor: 'margen_vencido', valeHasta: '2026-03-07' }]);
    expect(ajuste.lineas).toMatchObject([{ cantidad: '-1.0000', causa: 'sin_causa_exceptuada' }]);
  });

  it('al volver a calcular dice que el porcentaje se anuló, y el conteo siguiente también', async () => {
    const caso = await prepararCasoDeMerma(c, { esPerecedero: true });
    const margenId = await dictaminarCaso(c, caso);
    await venderYContar(caso, '99');
    const [ajuste] = await porAprobar(caso);
    await dueno().post(`${MERMAS}/${margenId}/anular`, { motivo: 'Mal escrito' });

    const calculado = await dueno().post(`${AJUSTES}/${ajuste.id}/recalcular-merma`, {});

    expect(calculado.cuerpo.mermas, JSON.stringify(calculado.cuerpo)).toMatchObject([
      { sinMermaPor: 'margen_anulado' },
    ]);
    await aprobarAjuste(c.aprobador, ajuste.id);
    await contarYCerrarCaso(c, caso, { contado: '98', fecha: '2026-03-12' });
    const [siguiente] = await porAprobar(caso);
    expect(siguiente.mermas).toMatchObject([{ sinMermaPor: 'margen_anulado' }]);
  });

  it('con otro faltante por aprobar del artículo no separa otra vez', async () => {
    const caso = await prepararCasoDeMerma(c, { esPerecedero: true });
    await dictaminarCaso(c, caso);
    await venderYContar(caso, '99');
    await contarYCerrarCaso(c, caso, { contado: '98', fecha: '2026-03-12' });

    const ajustes = await porAprobar(caso);
    const motivos = ajustes.flatMap((a: any) => a.mermas.map((m: any) => m.sinMermaPor));
    expect(motivos.sort()).toEqual([null, 'ajuste_pendiente'].sort());
  });

  it('el acta se puede completar con el mes cerrado y deja de estar por confirmar', async () => {
    const caso = await prepararCasoDeMerma(c, { esPerecedero: true });
    await dictaminarCaso(c, caso);
    await venderYContar(caso, '99');
    const [ajuste] = await porAprobar(caso);
    const aprobado = (await aprobarAjuste(c.aprobador, ajuste.id)).cuerpo;
    const revision = (await revisarMes(dueno(), '2026-03-01')).cuerpo;
    expect(JSON.stringify(revision)).toContain('iva_de_merma_por_confirmar');

    for (const periodo of ['2026-01-01', '2026-02-01']) await cerrarMes(dueno(), periodo);
    const cierre = await cerrarMes(dueno(), '2026-03-01');
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    const ruta = `${AJUSTES}/${ajuste.id}/lineas/${aprobado.lineas[0].id}/soporte-posterior?soporteNumero=Acta-1`;
    const completado = await c.aprobador.subirImagen('POST', ruta, await crearImagenPng());

    expect(completado.estado, JSON.stringify(completado.cuerpo)).toBe(200);
    expect(completado.cuerpo.lineas).toMatchObject([{ causa: 'merma_normal', conSoporte: true }]);
  });
});
