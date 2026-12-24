import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CicloCerradoParaSubproducto, CicloParaLabor } from '../../servicios/catalogos-de-cultivos.api';
import {
  fechaLimiteDeSubproducto,
  GRUPO_CERRADOS,
  notaDeCicloCerrado,
  opcionesDeCiclosParaCosecha,
} from './ciclos-cerrados-para-cosecha';

const abierto = (id: string, nombre: string, estado: CicloParaLabor['estado'] = 'en_curso'): CicloParaLabor => ({
  id,
  codigo: id.toUpperCase(),
  nombre,
  localidadId: 'l1',
  estado,
  baseDeLaCosecha: null,
  parcelas: [],
});
const cerrado = (id: string, nombre: string, fechaDeCierre = '2026-11-30'): CicloCerradoParaSubproducto => ({
  id,
  codigo: id.toUpperCase(),
  nombre,
  localidadId: 'l1',
  fechaDeCierre,
  baseDeLaCosecha: null,
  parcelas: [],
});

describe('ciclos para registrar una cosecha', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('suma los días de la ventana a la fecha del cierre, también al cruzar de año', () => {
    expect(fechaLimiteDeSubproducto('2026-11-30', 90)).toBe('2027-02-28');
    expect(fechaLimiteDeSubproducto('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('sin ciclos cerrados no rotula grupos: queda la lista de siempre', () => {
    const opciones = opcionesDeCiclosParaCosecha([abierto('a', 'Maíz'), abierto('p', 'Plan', 'planificado')], [], 90);
    expect(opciones.map((o) => o.texto)).toEqual(['Elija el ciclo', 'A · Maíz']);
    expect(opciones.every((o) => o.grupo === undefined)).toBe(true);
  });

  it('con ciclos cerrados los pone en su grupo, por nombre, con hasta cuándo se puede anotar', () => {
    const opciones = opcionesDeCiclosParaCosecha(
      [abierto('b', 'Tabaco')],
      [cerrado('z', 'Zanahoria'), cerrado('m', 'Milpa')],
      90,
    );
    const delGrupo = opciones.filter((o) => o.grupo === GRUPO_CERRADOS);
    expect(delGrupo.map((o) => o.valor)).toEqual(['m', 'z']);
    expect(delGrupo[0]?.texto).toMatch(/se puede anotar hasta el/);
    expect(opciones.find((o) => o.valor === 'b')?.grupo).toBe('En curso');
  });

  it('avisa que un ciclo cerrado solo recibe subproductos y no es de otro ciclo', () => {
    expect(notaDeCicloCerrado('m', [cerrado('m', 'Milpa')], 90)).toMatch(/solo se anotan sus subproductos/);
    expect(notaDeCicloCerrado('b', [cerrado('m', 'Milpa')], 90)).toBe('');
    expect(notaDeCicloCerrado(null, [], 90)).toBe('');
  });
});
