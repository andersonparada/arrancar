import { describe, expect, it } from 'vitest';
import type { Puesto } from '../../servicios/puestos.api';
import {
  altaRapidaNueva,
  contratoResultante,
  datosDeAltaRapida,
  errorDeLaPersona,
  erroresDelLote,
  personaNueva,
  personasPorMandar,
} from './edicion-de-alta-rapida';

const temporal = { naturalezaDeLaLabor: 'temporal' } as Puesto;

function lote() {
  const edicion = altaRapidaNueva();
  edicion.localidadId = 'L1';
  edicion.puestoId = 'P1';
  edicion.grupoDePagoId = 'G1';
  edicion.fechaDeInicio = '2026-12-14';
  return edicion;
}

describe('alta rápida', () => {
  it('una fila nueva repite la vecindad de la anterior', () => {
    const anterior = { ...personaNueva(1), departamentoCodigo: '19', municipioCodigo: '1901' };
    expect(personaNueva(2, anterior)).toMatchObject({ departamentoCodigo: '19', municipioCodigo: '1901' });
  });

  it('las filas sin tocar no se mandan', () => {
    const edicion = lote();
    edicion.personas = [{ ...personaNueva(1), nombres: 'Ana' }, personaNueva(2)];
    expect(personasPorMandar(edicion)).toHaveLength(1);
  });

  it('el contrato sale del puesto si no se eligió uno', () => {
    expect(contratoResultante(lote(), temporal)).toBe('plazo_fijo');
    expect(contratoResultante({ ...lote(), tipoDeContrato: 'indefinido' }, temporal)).toBe('indefinido');
    expect(contratoResultante(lote(), null)).toBe('indefinido');
  });

  it('manda el DPI sin espacios ni guiones y la clave de idempotencia', () => {
    const edicion = lote();
    edicion.personas = [{ ...personaNueva(1), nombres: 'Ana', dpi: '2345 67890 0101', sexo: 'F', esMadre: true }];
    const datos = datosDeAltaRapida(edicion, { puesto: temporal, claveDeIdempotencia: 'clave-1' });
    expect(datos.claveDeIdempotencia).toBe('clave-1');
    expect(datos.personas[0]).toMatchObject({ dpi: '2345678900101', esMadre: true });
  });

  it('la declaración de mayoría solo viaja sin fecha de nacimiento', () => {
    const edicion = lote();
    edicion.personas = [
      { ...personaNueva(1), nombres: 'A', declaraMayoriaDeEdad: true },
      { ...personaNueva(2), nombres: 'B', declaraMayoriaDeEdad: true, fechaDeNacimiento: '2000-01-01' },
    ];
    const personas = datosDeAltaRapida(edicion, { puesto: null, claveDeIdempotencia: 'k' }).personas;
    expect(personas.map((p) => p.declaraMayoriaDeEdad)).toEqual([true, false]);
  });

  it('sin elección no viaja el tipo de contrato; con elección sí', () => {
    const contexto = { puesto: temporal, claveDeIdempotencia: 'k' };
    expect(datosDeAltaRapida(lote(), contexto)).not.toHaveProperty('tipoDeContrato');
    const elegido = datosDeAltaRapida({ ...lote(), tipoDeContrato: 'indefinido' }, contexto);
    expect(elegido.tipoDeContrato).toBe('indefinido');
  });

  it('con contrato indefinido no viaja la fecha de fin', () => {
    const edicion = { ...lote(), fechaDeFinEstimada: '2027-01-01' };
    expect(datosDeAltaRapida(edicion, { puesto: null, claveDeIdempotencia: 'k' }).fechaDeFinEstimada).toBeNull();
  });

  it('los errores del servidor se ubican por la posición de la persona', () => {
    const errores = { 'personas.1.dpi': 'DPI repetido.', personas: 'Sin personas.' };
    expect(errorDeLaPersona(errores, 1, 'dpi')).toBe('DPI repetido.');
    expect(erroresDelLote(errores)).toEqual(['Sin personas.']);
  });
});
