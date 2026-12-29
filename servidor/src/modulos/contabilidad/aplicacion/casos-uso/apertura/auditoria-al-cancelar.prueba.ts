/** Cancelar las aperturas deja rastro sin el tercero de las líneas de lectura reservada (P-14). */
import { describe, expect, it } from 'vitest';
import {
  armarEscenarioDeApertura,
  operador,
  saldosDeCuentasPorPagar,
} from '../../../pruebas/escenario-de-apertura.soporte.js';

describe('cancelar las aperturas y la auditoría', () => {
  it('no guarda el tercero de una línea de un embargo', async () => {
    const e = await armarEscenarioDeApertura();
    e.saldos.respuestas = [{ modulo: 'cuentas-por-pagar', saldos: saldosDeCuentasPorPagar() }];
    await e.armar.ejecutar(operador, await e.inicio());
    const obtener = e.partidas.obtener.bind(e.partidas);
    e.partidas.obtener = async (partidaId) => {
      const partida = await obtener(partidaId);
      const [primera, ...resto] = partida.lineas;
      const embargo = { ...primera!, referenciaReservada: 'Orden 7', terceroNombre: 'Ana Pérez' };
      return { ...partida, lineas: [embargo, ...resto] };
    };

    await e.cancelar.ejecutar(operador, { inicio: await e.inicio(), motivo: 'Se reabrió la carga' });

    const [entrada] = e.auditoria.entradas;
    expect(entrada?.anterior).toMatchObject({
      lineas: expect.arrayContaining([
        expect.objectContaining({ referenciaReservada: 'Orden 7', terceroId: null, terceroNombre: null }),
      ]),
    });
    expect(JSON.stringify(e.auditoria.entradas)).not.toContain('Ana Pérez');
  });
});
