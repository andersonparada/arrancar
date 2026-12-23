import { describe, expect, it } from 'vitest';
import type { ConsultasParaContabilidad } from '../../puertos/consultas-para-contabilidad.js';
import { ResponderAContabilidadDeCuentasPorLiquidar } from './responder-a-contabilidad.js';

const consultas = (cambios: Partial<ConsultasParaContabilidad> = {}): ConsultasParaContabilidad => ({
  anticiposPorLiquidar: async () => ({ porJustificarCentavos: 150_000, cantidad: 2 }),
  documentosSinAsignar: async () => ({
    saldoCentavos: -56_000,
    cantidad: 1,
    atrasados: { cantidad: 1, desde: '2026-04-02' },
  }),
  documentosYaAsignados: async () => ({ saldoCentavos: 89_600, cantidad: 1, atrasados: { cantidad: 0, desde: null } }),
  ...cambios,
});

const cargaDel = (fechaDeInicio: string | null) => ({ obtener: async () => ({ fechaDeInicio, cerrada: true }) });

const responderCon = (cambios: Partial<ConsultasParaContabilidad> = {}, fechaDeInicio: string | null = null) =>
  new ResponderAContabilidadDeCuentasPorLiquidar(consultas(cambios), cargaDel(fechaDeInicio));

const operador = { empresaId: 'e', cuentaId: 'c', usuarioId: 'u', esSuperacceso: false, recursosAlcanceTotal: [] };

describe('lo que Cuentas por liquidar responde a Contabilidad', () => {
  it('da lo que los anticipos tienen por justificar y los documentos sin asignar, con los atrasados en pendientes', async () => {
    const respuesta = await responderCon().saldos(operador, { fecha: '2026-05-31' });

    expect(respuesta.nombreDelModulo).toBe('Cuentas por liquidar');
    expect(respuesta.lineas).toMatchObject([
      { rol: 'anticipos_por_liquidar', llave: null, montoCentavos: 150_000 },
      { rol: 'documentos_por_asignar', llave: null, montoCentavos: -56_000 },
    ]);
    expect(respuesta.pendientes).toEqual([expect.stringContaining('más de 30 días sin asignar a un anticipo')]);
    expect(respuesta.pendientes[0]).toContain('2026-04-02');
  });

  it('informa las dos líneas aunque estén en cero y sin pendientes', async () => {
    const responder = responderCon({
      anticiposPorLiquidar: async () => ({ porJustificarCentavos: 0, cantidad: 0 }),
      documentosSinAsignar: async () => ({ saldoCentavos: 0, cantidad: 0, atrasados: { cantidad: 0, desde: null } }),
    });

    const respuesta = await responder.saldos(operador, { fecha: '2026-05-31' });

    expect(respuesta.lineas.map((l) => l.montoCentavos)).toEqual([0, 0]);
    expect(respuesta.pendientes).toEqual([]);
  });

  it('con un corte anterior al inicio de la empresa lleva lo ya asignado, con signo contrario y sin atrasados', async () => {
    const respuesta = await responderCon({}, '2026-06-01').saldos(operador, { fecha: '2026-05-31' });

    expect(respuesta.lineas[1]).toMatchObject({
      rol: 'documentos_por_asignar',
      montoCentavos: 89_600,
      etiqueta: 'Documentos asignados antes del inicio de la empresa (1)',
    });
    expect(respuesta.pendientes).toEqual([]);
  });

  it('con el corte en el inicio o después responde lo sin asignar', async () => {
    const respuesta = await responderCon({}, '2026-05-31').saldos(operador, { fecha: '2026-05-31' });

    expect(respuesta.lineas[1]).toMatchObject({ montoCentavos: -56_000 });
  });
});
