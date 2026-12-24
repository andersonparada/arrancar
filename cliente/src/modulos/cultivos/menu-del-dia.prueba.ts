import { describe, expect, it } from 'vitest';
import { construirMenu } from '@/modulos/core/menu/construir-menu';
import { moduloCultivos } from './modulo';

const rutas = (activos: string[], permisos: string[]) =>
  construirMenu([moduloCultivos], {
    moduloActivo: (clave) => activos.includes(clave),
    puede: (permiso) => permisos.includes(permiso),
    esSuperacceso: false,
  }).flatMap((grupo) => grupo.secciones.flatMap((seccion) => seccion.entradas.map(({ ruta }) => ruta)));

describe('El día de la cuadrilla en el menú de Cultivos', () => {
  const permiso = ['planilla.dias-de-cuadrilla.crear'];

  it('se ofrece con Planilla activa y el permiso de anotar el día', () => {
    expect(rutas(['cultivos', 'planilla'], permiso)).toContain('/planilla/dia');
  });

  it('sin Planilla o sin el permiso no aparece', () => {
    expect(rutas(['cultivos'], permiso)).not.toContain('/planilla/dia');
    expect(rutas(['cultivos', 'planilla'], [])).not.toContain('/planilla/dia');
  });
});
