import { describe, expect, it } from 'vitest';
import type { FormaDeLabor, Labor, PrecioRige } from '../../servicios/labores.tipos';
import {
  detallesDeLaFicha,
  detallesDeLaTarjeta,
  faltaPrecio,
  filtrarLabores,
  ordenarPrecios,
  resumenDePrecio,
  tituloDeForma,
} from './detalles-de-labor';
import { opcionesDeDestino } from './opciones-de-labor';

const formatos = { precio: (v: string) => `Q${v}`, fecha: (v: string) => v };
const precio = (cambios: Partial<PrecioRige> = {}): PrecioRige => ({
  id: 'p',
  localidadId: null,
  localidadNombre: null,
  precio: '12',
  vigenteDesde: '2026-12-01',
  ...cambios,
});
const forma = (cambios: Partial<FormaDeLabor> = {}): FormaDeLabor => ({
  id: 'f',
  laborId: 'l',
  forma: 'destajo',
  variante: null,
  unidad: 'caja',
  medida: null,
  usaJornalDeLaPersona: false,
  seSumaAlDia: false,
  cantidadPropuesta: 'por_persona',
  m2PorUnidad: null,
  predeterminada: false,
  conceptoId: 'c',
  conceptoNombre: 'Destajo',
  activo: true,
  preciosVigentes: [],
  preciosProximos: [],
  ...cambios,
});
const labor = (nombre: string, activo = true, formas: FormaDeLabor[] = []): Labor => ({
  id: nombre,
  nombre,
  activo,
  formas,
  destinoDelCosto: null,
  actividad: null,
  construccionOMejora: false,
  peligrosa: false,
});

describe('detalles de una labor', () => {
  it('nombra la forma por cómo se paga', () => {
    expect(tituloDeForma(forma({ variante: '2 sacos' }))).toBe('Por caja · 2 sacos');
    expect(tituloDeForma(forma({ forma: 'dia', unidad: null }))).toBe('Por día');
  });

  it('resume el precio general y las fincas con el suyo', () => {
    const fincas = forma({ preciosVigentes: [precio(), precio({ id: 's', localidadId: 's' })] });
    expect(resumenDePrecio(fincas, formatos)).toBe('Q12 · 1 localidad con el suyo');
    expect(resumenDePrecio(forma({ preciosVigentes: [precio({ precio: null })] }), formatos)).toBe('Con precio');
    expect(resumenDePrecio(forma({ usaJornalDeLaPersona: true }), formatos)).toBe('El jornal de cada persona');
  });

  it('solo falta el precio si no hay ni vigente ni cargado para después', () => {
    const despues = forma({ preciosProximos: [precio({ vigenteDesde: '2027-01-01' })] });
    expect(faltaPrecio(forma())).toBe(true);
    expect(faltaPrecio(despues)).toBe(false);
    expect(resumenDePrecio(despues, formatos)).toBe('Con precio desde el 2027-01-01');
    expect(resumenDePrecio(forma(), formatos)).toBe('Sin precio');
  });

  it('avisa en la tarjeta cuando no se ha dicho cómo se paga', () => {
    expect(detallesDeLaTarjeta(labor('Corte'), formatos)[0]!.valor).toBe('Falta decirlo');
  });

  it('pone el precio general primero y las localidades por nombre', () => {
    const lista = ordenarPrecios([
      precio({ localidadId: 'z', localidadNombre: 'Zapote' }),
      precio({ localidadId: 'a', localidadNombre: 'Alba' }),
      precio(),
    ]);
    expect(lista.map((p) => p.localidadNombre)).toEqual([null, 'Alba', 'Zapote']);
  });

  it('busca sin tildes, por nombre, y esconde las inactivas', () => {
    const lista = [labor('Riego'), labor('Ensarté'), labor('Vieja', false)];
    expect(filtrarLabores(lista, '', false).map((l) => l.nombre)).toEqual(['Ensarté', 'Riego']);
    expect(filtrarLabores(lista, 'ensarte', false)).toHaveLength(1);
    expect(filtrarLabores(lista, '', true)).toHaveLength(3);
  });

  it('el trabajo común del campo solo se ofrece cuando hay siembras', () => {
    const valores = (conCampo: boolean) => opcionesDeDestino(conCampo).map((o) => o.valor);
    expect(valores(false)).not.toContain('comun_del_campo');
    expect(valores(true)).toContain('comun_del_campo');
  });
});

describe('el destino Producción con Ganadería', () => {
  const deAnimales = { ...labor('Ordeño'), destinoDelCosto: 'produccion' as const };
  const destino = (detalles: { etiqueta: string; valor: unknown }[]) =>
    detalles.find(({ etiqueta }) => etiqueta === 'Destino')?.valor;

  it('se lee «Con los animales» en la lista, en los datos y en el selector', () => {
    expect(destino(detallesDeLaTarjeta(deAnimales, formatos, true))).toBe('Con los animales');
    expect(destino(detallesDeLaFicha(deAnimales, true))).toBe('Con los animales');
    expect(opcionesDeDestino(false, true).map(({ texto }) => texto)).toContain('Con los animales');
  });

  it('sin Ganadería sigue siendo «Producción» y la lista no lo dice', () => {
    expect(destino(detallesDeLaTarjeta(deAnimales, formatos))).toBeUndefined();
    expect(destino(detallesDeLaFicha(deAnimales))).toBe('Producción');
    expect(opcionesDeDestino(false).map(({ texto }) => texto)).not.toContain('Con los animales');
  });
});
