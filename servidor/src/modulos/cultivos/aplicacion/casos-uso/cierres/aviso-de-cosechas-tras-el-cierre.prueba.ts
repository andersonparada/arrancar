import { beforeEach, describe, expect, it } from 'vitest';
import {
  TODO,
  armarCierres,
  conCosecha,
  operadorDeCierres as operador,
} from '../../../pruebas/armar-cierres.soporte.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ReabrirCiclo } from './reabrir-ciclo.js';

let a: ReturnType<typeof armarCierres>;

beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
});

async function cerrarYReabrir() {
  const cicloId = a.ciclo.id.valor;
  await new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId, solicitud: {}, vista: TODO });
  return new ReabrirCiclo(a.dependencias).ejecutar(operador, { cicloId, motivo: 'Faltaba un costo', vista: TODO });
}

describe('el aviso al reabrir con cosechas recibidas tras el cierre (decisión 2 del 2026-12-21)', () => {
  it('sin esas cosechas no avisa', async () => {
    const { avisos } = await cerrarYReabrir();

    expect(avisos.map((aviso) => aviso.codigo)).not.toContain('cosechas_tras_cierre_fuera_del_costo');
  });

  it('con ellas avisa la cantidad, sin montos, y reabre sin pedir anularlas', async () => {
    a.costos.trasElCierre = 2;

    const { avisos, cierre } = await cerrarYReabrir();

    expect(cierre.estado).toBe('revertido');
    expect(avisos).toContainEqual({
      codigo: 'cosechas_tras_cierre_fuera_del_costo',
      mensaje:
        'Este ciclo tiene 2 cosechas anotadas después del cierre (subproductos, descarte…). Quedan fuera del costo del ciclo. Si quiere incluirlas, anúlelas y vuelva a anotarlas con el ciclo abierto.',
    });
  });

  it('con una sola lo dice en singular', async () => {
    a.costos.trasElCierre = 1;

    const { avisos } = await cerrarYReabrir();

    expect(avisos.find((aviso) => aviso.codigo === 'cosechas_tras_cierre_fuera_del_costo')?.mensaje).toContain(
      '1 cosecha anotada después',
    );
  });
});
