/**
 * PL-EMB-1 (§43.3 c y §43.15, respuesta 2): con dinero común sin entregar, lo que dicen unos alimentos no lo cambia una
 * sola persona; y los que llegan después solo alcanzan lo común desde que rigen.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { comoUsuario } from './soporte/transaccion-de-embargos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { autorizada, avisosDe, herramientasDe, oficioCompleto } from './planilla-embargos-correcciones.soporte.js';

const entorno = usarEntornoApi();
const ALIMENTOS = { clase: 'embargo_alimentos', expediente: '01234-2026-00007', fechaDeNotificacion: '2026-03-05' };
let base: EmbargoRetenido;
let uso: ReturnType<typeof herramientasDe>;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Alimentos posteriores');
  uso = herramientasDe(base);
});

const alimentos = async (cambios: Record<string, unknown>) =>
  (await crearDescuento(base.cuenta.propietario, embargoDe(base.escenario, { ...ALIMENTOS, ...cambios }))).id;

async function devolvible(): Promise<string> {
  const [orden] = await comoPropietario<{ creado_por: string }>(
    'select creado_por from planilla.descuentos_programados where id = $1',
    [base.embargoId],
  );
  return comoUsuario({ cuenta: base.cuenta, usuarioId: orden!.creado_por }, async (sql) => {
    const [fila] = await sql<{ monto: string }>('select planilla.devolvible_de_embargo($1, null) as monto', [
      base.embargoId,
    ]);
    return fila!.monto;
  });
}

const DESDE_ABRIL = { inicioSegunElOficio: 'fecha', rigeDesde: '2026-04-01', alcanzaLoRetenido: 'no' };

describe('alimentos que llegan después de lo retenido', () => {
  let id: string;

  it('los que rigen desde un período posterior no alcanzan lo ya retenido', async () => {
    id = await alimentos(DESDE_ABRIL);

    expect(await devolvible()).toBe('100.00');
  });

  it('cambiar desde cuándo rigen queda por autorizar y la base no lo deja directo', async () => {
    const pedido = await uso.cambiar(
      id,
      'oficio',
      oficioCompleto({ ...ALIMENTOS, ...DESDE_ABRIL, rigeDesde: '2026-03-01' }),
    );
    await expect(uso.escribir('ordenes_de_embargo', id, "rige_desde = '2026-03-01'")).rejects.toThrow(
      /datos_de_alimentos_sin_autorizar/,
    );
    const [solicitud] = await uso.pendientes(id);
    const antes = await devolvible();
    autorizada(await uso.autorizar(solicitud!.id));

    expect(avisosDe(pedido)).toContain('queda_por_autorizar');
    expect(solicitud!.tipo).toBe('corregir_alcance');
    expect(antes).toBe('100.00');
    expect(await devolvible()).toBe('0.00');
  });

  it('los atrasos de un oficio con dinero común retenido quedan por autorizar', async () => {
    const conAtrasos = { ...ALIMENTOS, ...DESDE_ABRIL, rigeDesde: '2026-03-01', alimentosAtrasadosDesde: '2026-01-01' };
    const pedido = await uso.cambiar(id, 'oficio', oficioCompleto({ ...conAtrasos, montoDeAtrasos: '500' }));
    await expect(uso.escribir('ordenes_de_embargo', id, "trae_atrasos = 'no_esta_claro'")).rejects.toThrow(
      /datos_de_alimentos_sin_autorizar/,
    );
    const solicitud = (await uso.pendientes(id)).find((s) => s.tipo === 'corregir_alimentos_atrasados');
    autorizada(await uso.autorizar(solicitud!.id));

    expect(avisosDe(pedido)).toContain('queda_por_autorizar');
    expect(await uso.ficha(id)).toMatchObject({ alimentosAtrasadosDesde: '2026-01-01' });
    expect((await uso.ficha(id)).orden).toMatchObject({ traeAtrasos: 'si', montoDeAtrasos: '500.00' });
  });

  it('la recepción de unos alimentos con dinero común retenido no la mueve una sola persona', async () => {
    const pedido = await uso.cambiar(id, 'recepcion', { fechaDeNotificacion: '2026-03-20' });

    expect(avisosDe(pedido)).toContain('queda_por_autorizar');
    await expect(uso.escribir('descuentos_programados', id, "fecha_de_notificacion = '2026-03-20'")).rejects.toThrow(
      /cambio_sin_autorizar/,
    );
  });
});
