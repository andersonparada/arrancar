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

const anotado = [{ novedadId: '8f1c2b7e-1a2b-4c3d-9e8f-0123456789ab', origen: 'manual' }] as never;

const dia = { nombre: 'Ana', esAsueto: false, fecha: '2026-12-20', fechaAncla: '2026-12-14', anotado };

function preparar() {
  const anotadas: Intervencion[] = [];
  const cambiable = { ...novedad, anular: () => undefined, descansoEn: () => undefined } as unknown as Novedad;
  const dependencias = {
    novedades: { buscar: () => Promise.resolve(cambiable), guardar: () => Promise.resolve() },
    consultas: { obtener: () => Promise.resolve({}) },
    auditoria: { registrar: () => Promise.resolve() },
    reloj: { hoy: () => Promise.resolve('2026-12-29') },
    intervinientes: { anotar: (nuevas: Intervencion[]) => Promise.resolve(void anotadas.push(...nuevas)) },
  } as unknown as DependenciasDeNovedades;
  const diasComunes = { trabajoEn: () => Promise.resolve(false) } as never;
  return { arreglos: new ArreglosDeDiaComun(dependencias, diasComunes), anotadas };
}

describe('lo que se hace desde la planilla deja interviniente (S1)', () => {
  const esperada = {
    planillaId: 'planilla',
    usuarioId: 'quien-pone-el-precio',
    papel: 'novedad',
    referenciaId: '8f1c2b7e-1a2b-4c3d-9e8f-0123456789ab',
    localidadId: 'localidad',
  };

  it('al corregir: no puede aprobar lo que él mismo puso', async () => {
    const { arreglos, anotadas } = preparar();
    await arreglos.corregir(anotado, contexto, () => undefined);
    expect(anotadas).toEqual([esperada]);
  });

  it('con «No trabajó» y al anular, aunque solo se quite un pago', async () => {
    const { arreglos, anotadas } = preparar();
    await arreglos.noTrabajo(dia as never, contexto);
    expect(anotadas).toEqual([esperada]);
  });

  it('con «Descansó otro día»', async () => {
    const { arreglos, anotadas } = preparar();
    await arreglos.descansoOtroDia(dia as never, '2026-12-19', contexto);
    expect(anotadas).toEqual([esperada]);
  });
});
