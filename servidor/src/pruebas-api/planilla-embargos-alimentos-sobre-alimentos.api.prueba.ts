/**
 * PL-EMB-1 (§43.3 c): lo retenido puede ser de otra orden de alimentos, sin un quetzal común de por medio, y lo que dicen
 * unos alimentos posteriores sigue sin poder soltarlo una sola persona.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { terminarConAutorizacion } from './soporte/devolucion-de-embargo.js';
import { crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import {
  autorizarDevolver,
  codigoDe,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';
import { avisosDe, devolvibleDe, herramientasDe, oficioCompleto } from './planilla-embargos-correcciones.soporte.js';

const entorno = usarEntornoApi();
const POSTERIORES = {
  clase: 'embargo_alimentos',
  expediente: '01234-2026-00011',
  fechaDeNotificacion: '2026-04-06',
  fechaDeInicio: '2026-04-06',
};
const FRENAN = {
  inicioSegunElOficio: 'fecha',
  rigeDesde: '2026-03-01',
  alcanzaLoRetenido: 'si',
  traeAtrasos: 'no_esta_claro',
};
const SOLTARIAN = { rigeDesde: '2026-04-01', alcanzaLoRetenido: 'no', traeAtrasos: 'no_los_ordena' };
let base: EmbargoRetenido;
let uso: ReturnType<typeof herramientasDe>;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Alimentos sobre alimentos', { clase: 'embargo_alimentos' });
  uso = herramientasDe(base);
});

describe('alimentos posteriores sobre lo retenido por otros alimentos', () => {
  let posteriores: string;

  it('la única orden con dinero retenido corrige lo suyo sin segunda persona', async () => {
    const propios = { clase: 'embargo_alimentos', alcanzaLoRetenido: 'no' };
    const pedido = await uso.cambiar(base.embargoId, 'oficio', oficioCompleto(propios));

    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(200);
    expect(avisosDe(pedido)).not.toContain('queda_por_autorizar');
    expect((await uso.ficha(base.embargoId)).orden).toMatchObject({ alcanzaLoRetenido: 'no' });
  });

  it('frenan la devolución ya autorizada de los primeros', async () => {
    await terminarConAutorizacion({ solicita: base.cuenta.propietario, autoriza: base.autorizador }, base.embargoId);
    await autorizarDevolver(base, '100.00');
    const antes = await devolvibleDe(base);
    const orden = embargoDe(base.escenario, { ...POSTERIORES, ...FRENAN });
    posteriores = (await crearDescuento(base.cuenta.propietario, orden)).id;

    expect(antes).toBe('100.00');
    expect(await devolvibleDe(base)).toBe('0.00');
  });

  it('cambiar lo que dicen queda por autorizar y no suelta nada', async () => {
    const cambio = oficioCompleto({ ...POSTERIORES, ...FRENAN, ...SOLTARIAN });
    const pedido = await uso.cambiar(posteriores, 'oficio', cambio);
    const tipos = (await uso.pendientes(posteriores)).map((solicitud) => solicitud.tipo);

    expect(avisosDe(pedido)).toContain('queda_por_autorizar');
    expect(tipos.sort()).toEqual(['corregir_alcance', 'corregir_alimentos_atrasados']);
    expect(await devolvibleDe(base)).toBe('0.00');
  });

  it('tampoco por SQL, y el reintegro autorizado antes sigue rechazado', async () => {
    const asignaciones = ["rige_desde = '2026-04-01'", "alcanza_lo_retenido = 'no'", "trae_atrasos = 'no_los_ordena'"];
    for (const asignacion of asignaciones) {
      await expect(uso.escribir('ordenes_de_embargo', posteriores, asignacion)).rejects.toThrow(
        /datos_de_alimentos_sin_autorizar/,
      );
    }
    const reintegro = await reintegrarEmbargo(base);

    expect(reintegro.estado, JSON.stringify(reintegro.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(codigoDe(reintegro)).toBe('autorizacion_desactualizada');
  });
});
