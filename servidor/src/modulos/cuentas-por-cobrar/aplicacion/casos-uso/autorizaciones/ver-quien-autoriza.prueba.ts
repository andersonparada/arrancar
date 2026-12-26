import { beforeEach, describe, expect, it } from 'vitest';
import {
  ENCARGADO,
  EscenarioDeAutorizaciones,
  operador,
  CAJERO,
} from '../../../pruebas/escenario-de-autorizaciones.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { VerQuienAutoriza } from './ver-quien-autoriza.js';

let e: EscenarioDeAutorizaciones;
const ver = () =>
  new VerQuienAutoriza({
    guardia: guardiaDePrueba(),
    cajas: e.cajas,
    accesos: e.accesos,
    autorizantes: e.autorizantes,
    permisosDeUsuario: e.permisos,
    configuracion: { topeDelDirectoCentavos: async () => 500_000 },
  }).ejecutar(operador, { cajaId: e.cajaId, accion: 'anular_venta' });

beforeEach(async () => {
  e = await EscenarioDeAutorizaciones.armar();
  e.autorizantes.nombres = { [ENCARGADO]: 'Ana Ruiz' };
});

describe('VerQuienAutoriza', () => {
  it('con otra persona activa da su nombre', async () => {
    const { caso, texto } = await ver();

    expect(caso).toBe('otra');
    expect(texto).toContain('Pida a Ana Ruiz que escriba');
  });

  it('a quien no puede cobrar ni anular no le da nombres', async () => {
    e.permisos.darPermisos(CAJERO, []);

    const { caso, texto } = await ver();

    expect(caso).toBe('otra');
    expect(texto).not.toContain('Ana');
  });

  it('sin otra persona activa, es la única', async () => {
    e.autorizantes.activos = [CAJERO];

    await expect(ver()).resolves.toMatchObject({ caso: 'sola' });
  });

  it('sin otra persona y sin el permiso, nadie puede', async () => {
    e.autorizantes.activos = [CAJERO];
    e.permisos.darPermisos(CAJERO, []);

    await expect(ver()).resolves.toMatchObject({ caso: 'nadie' });
  });

  it('bloqueada, da la fecha en que se cumplen los 30 días', async () => {
    e.autorizantes.activos = [CAJERO];
    e.autorizantes.bajas = [ENCARGADO];

    const { caso, texto } = await ver();

    expect(caso).toBe('bloqueada');
    expect(texto).toContain('hasta el 19/01/2027');
  });

  it('el rechazo de los datos propios nombra a la otra persona', async () => {
    await expect(e.pedir({ usuario: 'cajero', contrasena: 'clave-del-cajero' })).rejects.toThrow(
      'No puede autorizar su propia anulación, porque Ana Ruiz también puede hacerlo.',
    );
  });
});
