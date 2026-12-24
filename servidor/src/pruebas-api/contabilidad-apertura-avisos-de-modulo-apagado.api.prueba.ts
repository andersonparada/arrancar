/**
 * CT-ORI-i: la revisión del cierre de la carga y la vista previa nombran al módulo apagado que solo tenía registros
 * tardíos y avisan de la compra tardía con líneas de activo fijo de un módulo apagado. Las pruebas van en orden.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import * as carga from './soporte/escenario-de-carga-y-modulos.js';
import { empresaSinSaldos } from './soporte/escenario-de-compra-tardia.js';

const PAGAR = 'cuentas-por-pagar';
const entorno = usarEntornoApi();
let e: carga.EmpresaConApertura;
/** Lo que la compra dejó en la puente de compras de activos, antes de cancelar la apertura. */
let enLaPuente: string;

const avisos = async () =>
  (await carga.revisionDeLaCarga(e)).hallazgos.filter(({ codigo }: { codigo: string }) =>
    codigo.endsWith('_de_modulo_apagado'),
  );

async function saldoDeLaPuente(): Promise<string> {
  const [fila] = await consultar<{ id: string }>(
    `select cuenta_id as id from contabilidad.enlaces where empresa_id = $1 and rol = 'puente_compras_de_activos'`,
    [e.empresaId],
  );
  return carga.saldoDe(e, fila!.id);
}

beforeAll(async () => {
  e = await empresaSinSaldos(entorno, 'ctavisostardios');
  const lineas = [{ conceptoId: e.escenario.conceptoId, total: '1120.00', esActivoFijo: true }];
  await new DocumentosPorPagarDePrueba(e.escenario, '2026-05-10').registrar({ lineas });
  enLaPuente = await saldoDeLaPuente();
  carga.esperar(await carga.reabrir(e));
});

describe('con Activos fijos apagado y una compra tardía con una línea de activo fijo', () => {
  it('la revisión del cierre la avisa con su módulo y su monto, sin bloquear', async () => {
    expect(Number(enLaPuente)).toBeGreaterThan(0);
    expect(await avisos()).toEqual([
      expect.objectContaining({
        codigo: 'compra_tardia_de_modulo_apagado',
        nivel: 'aviso',
        mensaje: expect.stringContaining(`con líneas suyas por Q ${enLaPuente}.`),
      }),
    ]);
  });

  it('el módulo de destino, apagado después, se nombra por sus registros tardíos, también en la vista previa', async () => {
    await carga.apagar(entorno, e, PAGAR);

    expect((await avisos()).map(({ mensaje }: { mensaje: string }) => mensaje.split(':')[0]).sort()).toEqual([
      'Activos fijos',
      'Cuentas por pagar',
    ]);
    const { modulos } = await carga.vistaPrevia(e, '2026-07-01');
    const deLaPerdida = modulos.find(({ modulo }: { modulo: string }) => modulo === PAGAR);
    expect(deLaPerdida.pendientes).toEqual([expect.stringContaining('antes de armar la apertura')]);
  });

  it('armada otra vez, la vista previa ya no los avisa', async () => {
    carga.esperar(await carga.cerrar(e));

    const { modulos } = await carga.vistaPrevia(e, '2026-07-01');

    expect(modulos.flatMap(({ pendientes }: { pendientes: string[] }) => pendientes)).toEqual([]);
  });
});
