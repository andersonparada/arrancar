/**
 * LC-DP-11 (QA-21, punto 7): sin ningún trabajador, Planilla no dice nada en la revisión de la carga; con uno, vuelve.
 * Con la base real.
 */
import { describe, expect, it } from 'vitest';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();

describe('Planilla encendida y sin trabajadores', () => {
  it('no sale en la revisión de la carga hasta que hay un trabajador', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Planilla sin nadie',
      usuario: 'propietariosinnadie',
      modulos: ['terceros', 'planilla', 'contabilidad'],
    });
    await fijarElInicioDeLaEmpresa(cuenta, '2026-01-01');
    const modulos = async () => {
      const ruta = `/api/empresas/${cuenta.empresaId}/carga-inicial/revision-de-cierre`;
      const revision = await cuenta.propietario.get(ruta);
      expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
      return (revision.cuerpo.modulos as Array<{ nombreDelModulo: string }>).map((m) => m.nombreDelModulo);
    };

    expect(await modulos()).not.toContain('Planilla');

    await prepararPlanilla(cuenta);

    expect(await modulos()).toContain('Planilla');
  });
});
