import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConsultasParaContabilidad } from '../../puertos/consultas-para-contabilidad.js';
import { ResponderAContabilidadDeCajaChica } from './responder-a-contabilidad.js';

const operadorBase: Operador = {
  empresaId: 'e',
  cuentaId: 'c',
  usuarioId: 'u',
  esSuperacceso: false,
  recursosAlcanceTotal: ['caja-chica.fondos'],
};

const consultas: ConsultasParaContabilidad = {
  saldosDeLosFondos: async () => [
    { fondoId: 'fondo-1', nombre: 'Finca', saldoCentavos: 183_000 },
    { fondoId: 'fondo-2', nombre: 'Oficina', saldoCentavos: 50_000 },
  ],
  documentosSinAsignar: async () => ({
    saldoCentavos: -112_000,
    cantidad: 2,
    atrasados: { cantidad: 1, desde: '2026-03-01' },
  }),
  documentosYaAsignados: async () => ({ saldoCentavos: 89_600, cantidad: 1, atrasados: { cantidad: 0, desde: null } }),
  fondosParaEnlazar: async () => [
    { id: 'fondo-1', nombre: 'Finca', activo: true },
    { id: 'fondo-3', nombre: 'Vieja', activo: false },
  ],
};

const cargaDel = (fechaDeInicio: string | null) => ({ obtener: async () => ({ fechaDeInicio, cerrada: true }) });

describe('lo que Caja chica responde a Contabilidad', () => {
  const responder = new ResponderAContabilidadDeCajaChica(consultas, cargaDel(null));

  it('da el efectivo de cada fondo y los documentos sin asignar, con los atrasados en pendientes', async () => {
    const respuesta = await responder.saldos(operadorBase, { fecha: '2026-05-31' });

    expect(respuesta.nombreDelModulo).toBe('Caja chica');
    expect(respuesta.lineas).toMatchObject([
      { rol: 'documentos_por_asignar', llave: null, montoCentavos: -112_000 },
      { rol: 'caja_chica', llave: 'fondo-1', montoCentavos: 183_000 },
      { rol: 'caja_chica', llave: 'fondo-2', montoCentavos: 50_000 },
    ]);
    expect(respuesta.pendientes).toEqual([expect.stringContaining('1 documento(s) con más de 30 días')]);
    expect(respuesta.pendientes[0]).toContain('2026-03-01');
  });

  it('siempre informa la línea de documentos por asignar, aunque esté en cero', async () => {
    const vacio = new ResponderAContabilidadDeCajaChica(
      {
        ...consultas,
        saldosDeLosFondos: async () => [],
        documentosSinAsignar: async () => ({ saldoCentavos: 0, cantidad: 0, atrasados: { cantidad: 0, desde: null } }),
      },
      cargaDel(null),
    );

    const respuesta = await vacio.saldos(operadorBase, { fecha: '2026-05-31' });

    expect(respuesta.lineas).toMatchObject([{ rol: 'documentos_por_asignar', montoCentavos: 0 }]);
    expect(respuesta.pendientes).toEqual([]);
  });

  it('sin alcance total sobre los fondos no informa los saldos por fondo y lo dice', async () => {
    const respuesta = await responder.saldos({ ...operadorBase, recursosAlcanceTotal: [] }, { fecha: '2026-05-31' });

    expect(respuesta.lineas.map(({ rol }) => rol)).toEqual(['documentos_por_asignar']);
    expect(respuesta.pendientes[0]).toContain('alcance total');
    expect(respuesta.alcanceIncompleto).toContain('un usuario que vea todos los fondos');
    expect(respuesta.alcanceIncompleto).not.toMatch(/Finca|Oficina/);
  });

  it('con un corte anterior al inicio de la empresa lleva lo ya asignado a los fondos', async () => {
    const antes = new ResponderAContabilidadDeCajaChica(consultas, cargaDel('2026-06-01'));

    const respuesta = await antes.saldos(operadorBase, { fecha: '2026-05-31' });

    expect(respuesta.lineas[0]).toMatchObject({
      rol: 'documentos_por_asignar',
      montoCentavos: 89_600,
      etiqueta: 'Documentos asignados antes del inicio de la empresa (1)',
    });
    expect(respuesta.pendientes).toEqual([]);
  });

  it('antes del inicio y sin ver todos los fondos no informa lo asignado y lo dice', async () => {
    const antes = new ResponderAContabilidadDeCajaChica(consultas, cargaDel('2026-06-01'));

    const respuesta = await antes.saldos({ ...operadorBase, recursosAlcanceTotal: [] }, { fecha: '2026-05-31' });

    expect(respuesta.lineas).toEqual([]);
    expect(respuesta.pendientes[0]).toContain('alcance total');
    expect(respuesta.pendientes[0]).toContain('asignados a un fondo antes del inicio de la empresa');
  });

  it('los fondos son la llave del rol caja_chica y de los demás roles no dice nada', async () => {
    expect(await responder.llaves({ rol: 'caja_chica' })).toEqual([
      { llave: 'fondo-1', nombre: 'Finca', activo: true },
      { llave: 'fondo-3', nombre: 'Vieja', activo: false },
    ]);
    expect(await responder.llaves({ rol: 'proveedores' })).toBeNull();
  });
});
