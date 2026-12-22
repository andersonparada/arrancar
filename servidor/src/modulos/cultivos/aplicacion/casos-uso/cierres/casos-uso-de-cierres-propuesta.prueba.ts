import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TODO,
  armarCierres,
  conCosecha,
  operadorDeCierres as operador,
} from '../../../pruebas/armar-cierres.soporte.js';
import { configuracionDeCultivos } from '../../../configuracion.js';
import { ProponerCierre } from './proponer-cierre.js';

let a: ReturnType<typeof armarCierres>;

beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
});

describe('proponer el cierre', () => {
  it('lee el ciclo sin bloquearlo ni cambiarlo: solo propone', async () => {
    const bloqueando = vi.spyOn(a.dependencias.ciclos, 'buscarBloqueando');

    await new ProponerCierre(a.dependencias).ejecutar(operador, {
      cicloId: a.ciclo.id.valor,
      solicitud: {},
      vista: TODO,
    });

    expect(bloqueando).not.toHaveBeenCalled();
    expect(a.ciclo.configuracionDeCosechas).toBeNull();
  });
});

describe('el aviso de subproducto pendiente (decisión 9 del 2026-12-21)', () => {
  it('se puede apagar por cuenta y por empresa, y viene encendido', () => {
    const variable = configuracionDeCultivos.find(
      (definicion) => definicion.clave === 'cultivos.cierre.avisar_subproducto_pendiente',
    );

    expect(variable?.niveles).toEqual(['cuenta', 'empresa']);
    expect(variable?.predeterminado).toBe(true);
  });
});
