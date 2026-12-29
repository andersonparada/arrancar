import { describe, expect, it } from 'vitest';
import type { Novedad } from '../../../dominio/novedad.js';
import type { Intervencion } from '../../puertos/puertos-de-planillas.js';
import type { DependenciasDeNovedades } from '../novedades/dependencias-de-novedades.js';
import { ArreglosDeDiaComun, type ContextoDelArreglo } from './arreglos-de-dia-comun.js';

const contexto = {
  operador: { usuarioId: 'quien-pone-el-precio', empresaId: 'empresa' },
  planillaId: 'planilla',
  motivo: 'Hizo otra labor.',
} as unknown as ContextoDelArreglo;

const novedad = {
  id: { valor: '8f1c2b7e-1a2b-4c3d-9e8f-0123456789ab' },
  instantanea: () => ({ clase: 'horas_en_descanso_o_asueto', localidadId: 'localidad' }),
} as unknown as Novedad;

describe('corregir lo anotado desde la planilla', () => {
  it('deja a quien lo corrige como interviniente: no puede aprobar lo que él mismo puso', async () => {
    const anotadas: Intervencion[] = [];
    const dependencias = {
      novedades: { buscar: () => Promise.resolve(novedad), guardar: () => Promise.resolve() },
      consultas: { obtener: () => Promise.resolve({}) },
      auditoria: { registrar: () => Promise.resolve() },
      intervinientes: { anotar: (nuevas: Intervencion[]) => Promise.resolve(void anotadas.push(...nuevas)) },
    } as unknown as DependenciasDeNovedades;
    const arreglos = new ArreglosDeDiaComun(dependencias, {} as never);
    const anotado = [{ novedadId: '8f1c2b7e-1a2b-4c3d-9e8f-0123456789ab' }] as never;

    await arreglos.corregir(anotado, contexto, () => undefined);

    expect(anotadas).toEqual([
      {
        planillaId: 'planilla',
        usuarioId: 'quien-pone-el-precio',
        papel: 'novedad',
        referenciaId: '8f1c2b7e-1a2b-4c3d-9e8f-0123456789ab',
        localidadId: 'localidad',
      },
    ]);
  });
});
