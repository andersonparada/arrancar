/** PRO-QA: el Mostrador no ofrece lo que una pérdida de producción por aprobar tiene apartado. */
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios-perdidas.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { articuloConLotes } from './soporte/escenario-de-lotes-a-la-venta.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { prepararDescarga, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Apartado');
});

describe('lo apartado en el Mostrador', () => {
  it('se resta de lo disponible y de su lote, y se dice cuánto es', async () => {
    const { articuloId, lote } = await articuloConLotes(e);
    const loteId = await lote(null, 100);
    const perdida = await mediador.enviar(
      await operadorDeLaCuenta(e.cuenta),
      'inventarios.registrar_perdida_de_produccion',
      {
        ...{ bodegaId: e.bodegaId, fecha: HOY, observaciones: 'Dañadas al producir', puedeAprobar: false },
        lineas: [{ articuloId, loteId, cantidad: '2', causa: 'sin_causa_exceptuada' }],
      },
    );
    expect(perdida.estado).toBe('por_aprobar');

    const { cuerpo } = await e.vendedor.get(`/api/${P}/mostrador/${e.cajaId}/existencias`);
    const articulos = cuerpo.articulos as { articuloId: string }[];

    expect(articulos.find((a) => a.articuloId === articuloId)).toMatchObject({
      disponible: '98.0000',
      apartado: '2.0000',
      lotes: [{ id: loteId, disponible: '98.0000' }],
    });
  });
});
