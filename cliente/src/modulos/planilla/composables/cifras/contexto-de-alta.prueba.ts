import { describe, expect, it } from 'vitest';
import type { ParametroLegal } from '../../servicios/cifras-de-la-ley.api';
import { avisoDeCorreccion, queRigeHoy, resumenDeAlta, type ContextoDeAlta } from './contexto-de-alta';
import { cifraNueva, type EdicionDeCifra } from './edicion-de-cifra';
import type { Formateadores } from './tarjetas-de-cifras';

const formato: Formateadores = { fecha: (v) => `f:${v}`, monto: (v) => `Q${v}` };
const igss = (vigenteDesde: string, version: number, valor: string): ParametroLegal => ({
  id: `${vigenteDesde}-${version}`,
  clave: 'igss_laboral_pct',
  vigenteDesde,
  version,
  valor,
  fuente: 'Acuerdo',
});

function edicionDeIgss(vigenteDesde: string): EdicionDeCifra {
  const edicion = cifraNueva('parametros');
  Object.assign(edicion.campos, { clave: 'igss_laboral_pct', valor: '5', vigenteDesde, fuente: 'Acuerdo' });
  return edicion;
}

const contexto: ContextoDeAlta = {
  hoy: [igss('2026-01-01', 2, '4.8300')],
  historial: [igss('2026-01-01', 1, '4.0000'), igss('2026-01-01', 2, '4.8300')],
};

describe('cifras de la ley: contexto de la alta', () => {
  it('dice qué rige hoy para la misma cifra', () => {
    expect(queRigeHoy(edicionDeIgss('2027-01-01'), contexto, formato)).toBe('Hoy rige: 4.83 %, desde f:2026-01-01.');
  });

  it('avisa que corrige cuando ya hay una cifra con la misma vigencia, con su versión mayor', () => {
    expect(avisoDeCorreccion(edicionDeIgss('2026-01-01'), contexto)).toContain('versión 2');
    expect(avisoDeCorreccion(edicionDeIgss('2027-01-01'), contexto)).toBeNull();
  });

  it('el resumen de la confirmación dice qué se carga, desde cuándo y que no se borra', () => {
    const lineas = resumenDeAlta(edicionDeIgss('2027-01-01'), contexto, formato);
    expect(lineas[0]).toBe('IGSS, cuota laboral: 5 %.');
    expect(lineas[1]).toBe('Rige desde f:2027-01-01.');
    expect(lineas.at(-1)).toContain('no se borra');
  });

  it('la escala nueva se resume por su número de escalones', () => {
    const edicion = cifraNueva('suspension');
    edicion.campos.vigenteDesde = '2027-01-01';
    expect(resumenDeAlta(edicion, { hoy: [], historial: [] }, formato)[0]).toContain('1 escalón(es)');
  });
});
