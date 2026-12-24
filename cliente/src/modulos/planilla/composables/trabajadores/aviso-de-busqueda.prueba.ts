import { describe, expect, it } from 'vitest';
import { ApiReferenciasDePlanilla } from '../../servicios/referencias-de-planilla.api';
import { avisoDeBusqueda } from './aviso-de-busqueda';

describe('buscar en Terceros', () => {
  const terceros = [
    { id: '1', tipo: 'individual', nombreMostrar: 'Berta', dpi: null, activo: true },
    { id: '2', tipo: 'juridica', nombreMostrar: 'Sindicato de Prueba', dpi: null, activo: true },
  ];
  const api = new ApiReferenciasDePlanilla({ obtener: () => Promise.resolve(terceros) } as never);

  it('el beneficiario encuentra también empresas; el trabajador solo personas', async () => {
    expect(await api.buscarTerceros('s')).toHaveLength(2);
    expect((await api.buscarPersonas('s')).map(({ id }) => id)).toEqual(['1']);
  });

  it('dice cuando no hay resultados y no estorba cuando sí', () => {
    expect(avisoDeBusqueda('coop', 0)).toContain('No hay resultados para «coop»');
    expect(avisoDeBusqueda('coop', 0)).toContain('en Clientes');
    expect(avisoDeBusqueda('c', 0)).toContain('2 letras');
    expect(avisoDeBusqueda('', 0)).toBeNull();
    expect(avisoDeBusqueda('coop', 2)).toBeNull();
  });
});
