import { describe, expect, it } from 'vitest';
import type { EstadoDeAlta } from '../../servicios/plataforma.api';
import { armarGuiaDeAlta, mensajeDeFalloDeLaGuia } from './guia-de-alta';

const estado = (sobre: Partial<EstadoDeAlta> = {}): EstadoDeAlta => ({
  modulos: [
    { clave: 'cultivos', nombre: 'Cultivos', activo: true },
    { clave: 'bancos', nombre: 'Bancos', activo: true },
    { clave: 'ganaderia', nombre: 'Ganadería', activo: false },
  ],
  empresas: [
    { empresaId: 'a', requeridas: [{ clave: 'x', descripcion: 'Tarifa', definida: true }] },
    {
      empresaId: 'b',
      requeridas: [
        { clave: 'x', descripcion: 'Tarifa', definida: false },
        { clave: 'y', descripcion: 'Otra', definida: false },
      ],
    },
  ],
  contacto: { propio: false, general: true },
  instalacion: [
    { clave: 'planilla.cifras_vigentes', descripcion: 'Cifras de ley', tipo: 'pendiente', lista: false },
    { clave: 'core.monedas_activas', descripcion: 'Solo quetzales', tipo: 'informativo', lista: true },
  ],
  ...sobre,
});
const nombres = [
  { id: 'a', nombre: 'Finca A' },
  { id: 'b', nombre: 'Finca B' },
];

describe('armarGuiaDeAlta', () => {
  it('lista solo los módulos contratados, por nombre', () => {
    expect(armarGuiaDeAlta(estado(), nombres).modulos).toEqual(['Bancos', 'Cultivos']);
  });

  it('pone primero la empresa con más pendientes y le pone nombre', () => {
    const { empresas } = armarGuiaDeAlta(estado(), nombres);
    expect(empresas.map((empresa) => empresa.nombre)).toEqual(['Finca B', 'Finca A']);
    expect(empresas[0]?.pendientes).toHaveLength(2);
    expect(empresas[1]?.listas).toBe(1);
  });

  it('cuenta pendientes de empresas y de la instalación', () => {
    expect(armarGuiaDeAlta(estado(), nombres).totalPendientes).toBe(3);
  });

  it('una empresa sin claves requeridas es completa y no suma pendientes', () => {
    const vista = armarGuiaDeAlta(estado({ empresas: [{ empresaId: 'a', requeridas: [] }], instalacion: [] }), nombres);
    expect(vista.empresas).toHaveLength(1);
    expect(vista.sinEmpresas).toBe(false);
    expect(vista.totalPendientes).toBe(0);
  });

  it('sin empresas activas cuenta como un pendiente', () => {
    const vista = armarGuiaDeAlta(estado({ empresas: [], instalacion: [] }), nombres);
    expect(vista.sinEmpresas).toBe(true);
    expect(vista.totalPendientes).toBe(1);
  });

  it('con todo listo no hay pendientes', () => {
    const listo = estado({
      empresas: [{ empresaId: 'a', requeridas: [] }],
      instalacion: [{ clave: 'c', descripcion: 'Solo quetzales', tipo: 'informativo', lista: true }],
    });
    const vista = armarGuiaDeAlta(listo, nombres);
    expect(vista.totalPendientes).toBe(0);
    expect(vista.instalacionInformativa).toEqual(['Solo quetzales']);
  });

  it('las monedas, aunque no estén «listas», nunca suman a los pendientes', () => {
    const vista = armarGuiaDeAlta(
      estado({
        empresas: [{ empresaId: 'a', requeridas: [] }],
        instalacion: [{ clave: 'core.monedas_activas', descripcion: 'x', tipo: 'informativo', lista: false }],
      }),
      nombres,
    );
    expect(vista.totalPendientes).toBe(0);
    expect(vista.instalacionPendiente).toEqual([]);
  });

  it('una empresa sin nombre conocido no rompe la guía', () => {
    expect(armarGuiaDeAlta(estado(), []).empresas[0]?.nombre).toBe('Empresa de la cuenta');
  });

  it('el contacto es informativo y nunca cuenta como pendiente', () => {
    const sin = armarGuiaDeAlta(
      estado({ contacto: { propio: false, general: false }, empresas: [{ empresaId: 'a', requeridas: [] }] }),
      nombres,
    );
    expect(sin.contacto).toContain('Comuníquese con quien le vendió el servicio');
    expect(sin.totalPendientes).toBe(1);
    expect(armarGuiaDeAlta(estado({ contacto: { propio: true, general: false } }), nombres).contacto).toContain(
      'propio',
    );
  });
});

describe('mensajeDeFalloDeLaGuia', () => {
  it('dice qué hacer en cada caso', () => {
    expect(mensajeDeFalloDeLaGuia(404)).toContain('no está disponible');
    expect(mensajeDeFalloDeLaGuia(403)).toContain('soporte');
    expect(mensajeDeFalloDeLaGuia(500)).toContain('Intente de nuevo');
  });
});
