/** PL-EMB-1, paso 6b (§43.16 G): quién paga cuando otra persona autorizó el cambio de a quién se entrega. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { codigoDe } from './planilla-embargos-reintegro.soporte.js';
import { anularLaDeDelante, prepararLiberada, resolverPendiente } from './planilla-retenciones-liberado.soporte.js';
import { RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS, porTransferencia } from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();
let otra: Awaited<ReturnType<typeof prepararLiberada>>;

beforeAll(async () => {
  otra = await prepararLiberada(entorno, 'Cambio de receptor');
});

describe('quien autorizó el cambio de a quién se entrega', () => {
  const MOTIVO = 'No hay otra persona en la finca';

  it('no paga ni con excepción; quien registró la orden, solo con «avisar» y motivo', async () => {
    await anularLaDeDelante(otra);
    const cambio = await otra.x.put(`${RUTA_DE_DESCUENTOS}/${otra.embargoId}/entrega`, {
      entregaOrdenada: 'al_juzgado',
      receptorOrdenado: 'Tesorería del juzgado',
      motivo: 'El juzgado manda entregarlo allí',
    });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBeLessThan(300);
    await resolverPendiente(otra.x, otra.y, 'cambiar_entrega');
    const pagar = (cliente: typeof otra.x, cambios: Record<string, unknown> = {}) =>
      cliente.post(PAGOS, porTransferencia(otra, [otra.linea.id], cambios));
    const separacion = (valor: string) => otra.configurar('planilla.embargos.separacion_al_pagar', valor);

    expect(codigoDe(await pagar(otra.x, { motivoDeSeparacion: MOTIVO }))).toBe('paga_otra_persona');
    await separacion('avisar');
    expect(codigoDe(await pagar(otra.y, { motivoDeSeparacion: MOTIVO }))).toBe('paga_otra_persona');
    const pagado = await pagar(otra.x, { motivoDeSeparacion: MOTIVO });

    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
    expect(pagado.cuerpo).toMatchObject({
      separacion: 'excepcion',
      coincidencias: ['registro_la_orden', 'registro_el_destino'],
    });
    const ficha = await otra.x.get(`${PAGOS}/${pagado.cuerpo.id}`);
    expect(ficha.cuerpo.senales.autorizaciones).toMatchObject([
      { por: 'cambio_de_entrega', nombre: 'Segunda Persona' },
    ]);
  });
});
