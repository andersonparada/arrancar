/**
 * ASU-EMP: los asuetos de la empresa se pagan, no dejan aprobar lo calculado sin ellos, no se eliminan ya usados y en lo
 * aprobado avisan lo que faltó, que paga la complementaria. Jornal de Q128.00; semanas de lunes a domingo desde el 2 de
 * marzo de 2026.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  accionesDeAsuetos,
  datosDelAsueto,
  MOTIVOS,
  pagado,
  prepararAsuetos,
  RUTA_DE_ASUETOS,
} from './planilla-asuetos-de-empresa.soporte.js';
import type { EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let de: EscenarioDePlanilla;

const { enLaPlanilla, exito, asuetoDeEmpresa, calculada, sinPagar } = accionesDeAsuetos(() => ({ cuenta, de }));

beforeAll(async () => {
  ({ cuenta, de } = await prepararAsuetos(entorno, 'Asuetos pagados'));
}, 120_000);

describe('los asuetos de la empresa en la planilla', () => {
  it('paga el día sin trabajarlo y lo cuenta para el séptimo; con uno de ley en la fecha, una sola vez', async () => {
    await asuetoDeEmpresa('2026-03-04');
    const id = await calculada(0, ['2026-03-02', '2026-03-03', '2026-03-05', '2026-03-06', '2026-03-07']);

    expect(await pagado(id, 'asueto_pagado')).toBe('128.00');
    expect(await pagado(id, 'septimo_dia')).toBe('128.00');

    await asuetoDeEmpresa('2026-05-01');
    const mayo = await calculada(8, ['2026-04-27', '2026-04-28', '2026-04-29', '2026-04-30']);
    expect(await pagado(mayo, 'asueto_pagado')).toBe('128.00');
  }, 120_000);

  it('lo calculado antes de registrarlo no se aprueba; ya pagado, no se elimina pero sí se inactiva', async () => {
    const id = await calculada(1, ['2026-03-09', '2026-03-10']);
    const asuetoId = await asuetoDeEmpresa('2026-03-11');

    const rechazada = await enLaPlanilla(id, 'aprobar', MOTIVOS);
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('asuetos_cambiados_desde_el_calculo');
    await exito(id, 'calcular');
    expect(await pagado(id, 'asueto_pagado')).toBe('128.00');
    await exito(id, 'aprobar', MOTIVOS);

    const eliminado = await cuenta.propietario.delete(`${RUTA_DE_ASUETOS}/${asuetoId}`);
    expect(eliminado.cuerpo.error?.codigo, JSON.stringify(eliminado.cuerpo)).toBe('asueto_de_empresa_usado');
    const inactivado = await cuenta.propietario.put(`${RUTA_DE_ASUETOS}/${asuetoId}`, {
      ...datosDelAsueto('2026-03-11'),
      activo: false,
    });
    expect(inactivado.estado, JSON.stringify(inactivado.cuerpo)).toBe(200);
  }, 120_000);

  it('en lo ya aprobado dice lo que faltó y la complementaria lo paga sin anotar nada', async () => {
    const id = await calculada(2, ['2026-03-16', '2026-03-17', '2026-03-19', '2026-03-20', '2026-03-21']);
    await exito(id, 'aprobar', MOTIVOS);
    expect(await sinPagar(id)).toEqual([]);
    await asuetoDeEmpresa('2026-03-18');

    // Cinco días daban un séptimo de Q106.67; con el asueto son seis.
    expect(await sinPagar(id)).toMatchObject([{ asueto: '128.00', septimo: '21.33' }]);

    const complementaria = (await exito(id, 'complementaria')) as { id: string };
    await exito(complementaria.id, 'calcular');
    expect(await pagado(complementaria.id, 'asueto_pagado')).toBe('128.00');
    expect(await pagado(complementaria.id, 'septimo_dia')).toBe('21.33');
    await exito(complementaria.id, 'aprobar', MOTIVOS);
    expect(await sinPagar(id)).toEqual([]);
  }, 120_000);
});
