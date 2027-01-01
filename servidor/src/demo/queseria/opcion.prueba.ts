/** EJ-QUESERIA: la quesería solo entra con `--queseria`; sin la opción, la demo carga lo mismo que antes. */
import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from '../calendario.js';
import { cargasDeEmpresas } from '../carga.js';
import { cuentasDeLaCarga, NOMBRES_DE_CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { seccionesDeLaHoja } from '../hoja/hoja.js';

const sinOpcion = calendarioDeLaDemo('2027-01-04', '2027-01-04');
const conOpcion = { ...sinOpcion, conQueseria: true as const };
const TRES = ['Finca Las Tres Ceibas (ejemplo)', 'Ferretería La Vereda (ejemplo)', 'Contaduría El Tamarindo (ejemplo)'];
const POTRERITO = 'Lácteos y Carnes El Potrerito (ejemplo)';

const nombresDe = (lista: readonly (readonly unknown[])[]) => lista.map(([nombre]) => nombre);

describe('sin la opción, la demo es la de las tres empresas', () => {
  it('las mismas cuentas, las mismas cargas en el mismo orden y las mismas secciones de la hoja', () => {
    expect(cuentasDeLaCarga(sinOpcion.conQueseria).map(({ nombre }) => nombre)).toEqual(TRES);
    expect(nombresDe(cargasDeEmpresas(sinOpcion))).toEqual(['comercio', 'finca', 'oficina']);
    expect(nombresDe(seccionesDeLaHoja(sinOpcion))).toEqual(['finca', 'comercio', 'oficina']);
    expect(sinOpcion).not.toHaveProperty('conQueseria');
  });
});

describe('con --queseria', () => {
  it('se suma al final, sin cambiar lo demás', () => {
    expect(cuentasDeLaCarga(true).map(({ nombre }) => nombre)).toEqual([...TRES, POTRERITO]);
    expect(nombresDe(cargasDeEmpresas(conOpcion))).toEqual(['comercio', 'finca', 'oficina', 'queseria']);
    expect(nombresDe(seccionesDeLaHoja(conOpcion))).toEqual(['finca', 'comercio', 'oficina', 'queseria']);
  });

  it('la base de la demo puede tener su cuenta (barrera B4)', () => {
    expect(NOMBRES_DE_CUENTAS_DE_DEMO).toEqual([...TRES, POTRERITO]);
  });

  it('toda ella dice que es de ejemplo y la dueña trabaja sola', () => {
    const [cuenta] = cuentasDeLaCarga(true).slice(-1);
    expect(cuenta!.empresas.map(({ nombre }) => nombre)).toEqual(['Quesería El Potrerito (ejemplo)']);
    expect(cuenta!.empresas[0].fiscal.regimenIva).toBe('pequeno_contribuyente');
    expect(cuenta!.empresas[0].direccion).toContain('Precios y rendimientos de ejemplo');
    expect(cuenta!.empleados).toEqual([]);
    expect(cuenta!.modulos).not.toContain('contabilidad');
    expect(cuenta!.modulos).not.toContain('ganaderia');
  });

  it('lleva Cuentas por pagar: sin un destino no podría registrar la factura de la leche (falta LC-DP)', () => {
    const [cuenta] = cuentasDeLaCarga(true).slice(-1);
    expect(cuenta!.modulos).toEqual(expect.arrayContaining(['libro-de-compras', 'cuentas-por-pagar']));
  });
});

describe('con --carniceria', () => {
  const conCarniceria = { ...conOpcion, conCarniceria: true as const };
  const [cuenta] = cuentasDeLaCarga(true, true).slice(-1);

  it('suma al final la carga y la hoja de la carnicería, sin quitar la quesería', () => {
    expect(cuentasDeLaCarga(true, true).map(({ nombre }) => nombre)).toEqual([...TRES, POTRERITO]);
    expect(nombresDe(cargasDeEmpresas(conCarniceria))).toEqual([
      ...['comercio', 'finca', 'oficina', 'queseria', 'carniceria'],
    ]);
    expect(nombresDe(seccionesDeLaHoja(conCarniceria))).toEqual([
      ...['finca', 'comercio', 'oficina', 'queseria', 'carniceria'],
    ]);
  });

  it('es la misma cuenta, con la quesería igual y tres personas en la carnicería', () => {
    const [soloQueseria] = cuentasDeLaCarga(true).slice(-1);
    expect(cuenta!.modulos).toEqual(soloQueseria!.modulos);
    expect(cuenta!.empresas[0]).toEqual(soloQueseria!.empresas[0]);
    expect(cuenta!.empresas.map(({ nombre }) => nombre)).toEqual([
      ...['Quesería El Potrerito (ejemplo)', 'Carnicería El Potrerito (ejemplo)'],
    ]);
    expect(cuenta!.empresas[1]!.fiscal.regimenIva).toBe('general');
    expect(cuenta!.empresas[1]!.direccion).toContain('Precios y rendimientos de ejemplo');
    expect(cuenta!.empleados.map(({ empresas }) => empresas)).toEqual([[1], [1], [1]]);
  });

  it('quien corta y la cajera no ven costos', () => {
    const [, corte, cajera] = cuenta!.roles;
    expect([...corte!.permisos, ...cajera!.permisos].filter((permiso) => permiso.includes('costos'))).toEqual([]);
  });
});
