import { beforeEach, describe, expect, it } from 'vitest';
import { escenarioDeCasos } from '../../../pruebas/escenario-de-casos.js';
import type { SolicitudDeCambioDeRubro } from '../../dto/rubro.dto.js';
import { ActualizarRubro } from './actualizar-rubro.js';

let e: ReturnType<typeof escenarioDeCasos>;
let rubroId = '';

beforeEach(async () => {
  e = escenarioDeCasos();
  rubroId = await e.rubro({ nombre: 'Abonos' });
});

const actualizar = (cambios: Partial<SolicitudDeCambioDeRubro> = {}) =>
  new ActualizarRubro({ ...e.dependencias, repositorio: e.rubros, consultas: e.rubros }).ejecutar(e.operador, {
    rubroId,
    solicitud: {
      ...{ nombre: 'Abonos', grupo: null, orden: 1, mide: 'gasto', activo: true },
      ...{ mueveDinero: true, pagaIva: true },
      ...cambios,
    },
  });

describe('cambiar un rubro', () => {
  it('audita todo cambio, con el rubro como estaba, y nada si no cambia', async () => {
    await actualizar();
    expect(e.auditoria.entradas).toEqual([]);

    await actualizar({ nombre: 'Fertilizantes' });

    expect(e.auditoria.entradas).toMatchObject([{ accion: 'corregir', anterior: { nombre: 'Abonos' } }]);
  });

  it('en un presupuesto aprobado, «mueve dinero» y «paga IVA» piden motivo', async () => {
    e.rubros.aprobados.add(rubroId);

    await expect(actualizar({ mueveDinero: false })).rejects.toThrow('motivo');
    await expect(actualizar({ pagaIva: false })).rejects.toThrow('motivo');
    await actualizar({ nombre: 'Fertilizantes' });
    await actualizar({ nombre: 'Fertilizantes', pagaIva: false, motivo: 'Es exento' });

    expect(e.auditoria.entradas.at(-1)).toMatchObject({ motivo: 'Es exento', anterior: { pagaIva: true } });
  });

  it('sin presupuesto aprobado no lo pide, e inactivar conserva su acción', async () => {
    await actualizar({ mueveDinero: false, activo: false });

    expect(e.auditoria.acciones()).toEqual(['presupuestos.rubros:inactivar']);
  });
});
