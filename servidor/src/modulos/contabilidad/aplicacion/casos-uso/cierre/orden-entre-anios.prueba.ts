import { describe, expect, it } from 'vitest';
import { armarEscenarioDeCierre, operador } from '../../../pruebas/escenario-de-cierre.soporte.js';

describe('el orden entre años', () => {
  it('diciembre de 2027 no se cierra con 2026 sin su período de cierre', async () => {
    const escenario = await armarEscenarioDeCierre();
    escenario.reloj.fecha = '2028-01-15';
    const meses = Array.from({ length: 11 }, (_, i) => ({ ejercicio: 2027, mes: i + 1 }));
    await escenario.periodos.asegurarMeses(meses);
    for (const clave of meses) {
      const datos = { usuarioId: operador.usuarioId, ahora: new Date(), revision: null, motivo: null };
      await escenario.periodos.marcarCerrado(clave, datos);
    }

    const diciembre = { ejercicio: 2027, mes: 12 };
    const { huella, faltantes } = await escenario.revisar.ejecutar(operador, diciembre);

    // La revisión ya lo dice, antes de que se intente cerrar.
    expect(faltantes).toEqual([
      expect.objectContaining({ codigo: 'ejercicio_anterior_sin_cerrar', detalles: { ejercicio: 2026 } }),
    ]);
    const noviembre = await escenario.revisar.ejecutar(operador, { ejercicio: 2027, mes: 11 });
    expect(noviembre.faltantes).toEqual([]);

    await expect(escenario.cerrar.ejecutar(operador, diciembre, { huella })).rejects.toMatchObject({
      codigo: 'ejercicio_anterior_sin_cerrar',
    });
  });
});
