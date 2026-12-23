import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { documentoDePrueba } from './documentos-por-cobrar.soporte';
import {
  cantidadDeFiltros,
  consultaDeDocumentos,
  filtrosIniciales,
  paginasEnTotal,
  rangoMostrado,
} from './filtros-de-documentos';
import { detallesDeLista, tituloDeDocumento } from './detalles-de-documento';

beforeEach(() => setActivePinia(createPinia()));

describe('filtros de la lista', () => {
  it('al abrir trae lo vigente con saldo y no cuenta como filtro puesto', () => {
    expect(cantidadDeFiltros(filtrosIniciales())).toBe(0);
    expect(consultaDeDocumentos(filtrosIniciales(), { pagina: 1 })).toEqual({
      clienteId: undefined,
      clase: undefined,
      estado: 'vigente',
      soloVencidos: undefined,
      conSaldo: true,
      sinContrasena: undefined,
      pagina: 1,
      limite: 50,
    });
  });

  it('manda solo lo que se escogió', () => {
    const filtros = { ...filtrosIniciales(), clase: 'cargo' as const, soloVencidos: true, conSaldo: false };
    expect(cantidadDeFiltros(filtros)).toBe(3);
    const consulta = consultaDeDocumentos(filtros, { clienteId: 'cli-1', pagina: 2 });
    expect(consulta).toMatchObject({ clienteId: 'cli-1', clase: 'cargo', soloVencidos: true, pagina: 2 });
    expect(consulta.conSaldo).toBeUndefined();
  });

  it('pagina y describe el rango', () => {
    expect(paginasEnTotal(0, 50)).toBe(1);
    expect(paginasEnTotal(101, 50)).toBe(3);
    expect(rangoMostrado(2, 50, 120)).toBe('51 a 100 de 120');
    expect(rangoMostrado(1, 50, 0)).toBe('0 de 0');
  });
});

describe('textos del documento', () => {
  it('titula con serie y número, y cae al código si no conoce el tipo', () => {
    expect(tituloDeDocumento(documentoDePrueba())).toBe('Factura A-123');
    expect(tituloDeDocumento(documentoDePrueba({ serie: null, tipo: 'raro' }))).toBe('Documento 123');
  });

  it('un abono se lee como libre para aplicar', () => {
    const etiquetas = detallesDeLista(documentoDePrueba({ clase: 'abono', vencimiento: null })).map((d) => d.etiqueta);
    expect(etiquetas).toContain('Libre para aplicar');
    expect(etiquetas).not.toContain('Vence');
  });
});
