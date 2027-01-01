import { describe, expect, it } from 'vitest';
import { escenarioDeCasos } from '../../../pruebas/escenario-de-casos.js';
import { RegistrarCambio } from '../cambios/registrar-cambio.js';
import { EliminarRenglon } from '../renglones/eliminar-renglon.js';
import { CopiarPresupuesto } from './copiar-presupuesto.js';

describe('lo que la copia omite', () => {
  it('deja fuera y cuenta lo de rubros inactivos y lo reducido a cero, no lo anotado en cero', async () => {
    const e = escenarioDeCasos();
    const activo = await e.rubro();
    const porInactivar = await e.rubro();
    const { id } = await e.crear();
    const reducido = (await e.agregar(id, activo)).id;
    await e.agregar(id, activo, { monto: '0', mes: '2026-07-01' });
    await e.agregar(id, porInactivar);
    await e.aprobar(id);
    const solicitud = { clase: 'reduccion' as const, renglonId: reducido, monto: '1000', motivo: null };
    await new RegistrarCambio(e.dependencias).ejecutar(e.operador, { presupuestoId: id, solicitud });
    const rubro = (await e.rubros.bloquear({ valor: porInactivar } as never))!;
    rubro.cambiarDatos({ ...rubro.instantanea(), activo: false });

    const copia = await new CopiarPresupuesto(e.dependencias).ejecutar(e.operador, {
      presupuestoId: id,
      solicitud: { nombre: 'Siembra 2027', mesInicial: '2027-05-01' },
    });

    expect(copia.omitidos).toBe(2);
    expect(copia.presupuesto.renglones).toMatchObject([{ mes: '2027-07-01', monto: '0.00' }]);
  });
});

describe('quitar un renglón', () => {
  it('se audita como renglón, no como su presupuesto', async () => {
    const e = escenarioDeCasos();
    const { id } = await e.crear();
    const renglonId = (await e.agregar(id, await e.rubro())).id;

    await new EliminarRenglon(e.dependencias).ejecutar(e.operador, { presupuestoId: id, renglonId });

    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'presupuestos.renglones', registroId: renglonId, anterior: { presupuestoId: id } },
    ]);
  });
});
