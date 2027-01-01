import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { DependenciasDeNotasRechazadas } from '../../apoyo/notas-rechazadas/dependencias.js';
import type { CambiosDeNotaRechazada } from '../../puertos/puertos-de-notas-rechazadas.js';
import { AnotarRechazoDeNota } from './anotar-rechazo-de-nota.js';

const AHORA = new Date('2026-12-31T12:00:00Z');
const AVISO = 'La retención tiene constancia: pídale al cliente que la rectifique.';

describe('anotar el rechazo de la SAT sobre una nota', () => {
  it('guarda lo que queda por revisar para quien decida', async () => {
    const anotado: CambiosDeNotaRechazada[] = [];
    const caso = new AnotarRechazoDeNota({
      guardia: { ejecutar: (_c: unknown, _r: unknown, trabajo: () => unknown) => trabajo() },
      lecturas: { certificacionDe: async () => ({ id: 'c', tipoDte: 'NCRE', documentoDeLibroId: 'd' }) },
      certificaciones: { rechazarPorLaSat: async () => undefined },
      rechazadas: { crear: async () => 'r', anotar: async (_: string, c: CambiosDeNotaRechazada) => anotado.push(c) },
      ordenes: { dejarSinEfecto: async () => ({ hecho: true, avisos: [AVISO] }) },
      auditoria: { registrar: async () => undefined },
      ahora: () => AHORA,
    } as unknown as DependenciasDeNotasRechazadas);

    await caso.ejecutar(operadorDePrueba(), {
      ...{ solicitudId: 's', documentoId: 'n', recurso: 'cuentas-por-cobrar.notas-de-venta' },
      aceptacion: 'rechazada',
    } as never);

    expect(anotado).toEqual([{ sinRebajarEn: AHORA, avisos: [AVISO] }]);
  });
});
