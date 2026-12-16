import type { FastifyBaseLogger } from 'fastify';
import { DatabaseError } from 'pg';
import { describe, expect, it } from 'vitest';
import { RegistroDeFallosEnPino } from './registro-de-fallos-en-pino.js';

function registrar(error: unknown): unknown[] {
  const escrito: unknown[] = [];
  const registro = { warn: (...argumentos: unknown[]) => escrito.push(argumentos) } as unknown as FastifyBaseLogger;
  new RegistroDeFallosEnPino(registro).fallo({ paso: 'core.roles', empresaId: 'e1', error });
  return escrito;
}

describe('registro de fallos de la guía en pino', () => {
  it('escribe solo el paso, la empresa y el código de PostgreSQL, sin el mensaje ni los parámetros', () => {
    const causa = Object.assign(new DatabaseError('select * from x where nit = $1', 0, 'error'), { code: '57014' });
    const escrito = registrar(new Error('Failed query: select ... params: 1234567-8', { cause: causa }));

    expect(escrito).toEqual([[{ paso: 'core.roles', empresaId: 'e1', codigo: '57014' }, 'Falló un paso de la guía']]);
    expect(JSON.stringify(escrito)).not.toContain('1234567');
  });

  it('un error que no viene de la base queda con código null', () => {
    expect(registrar(new Error('otro'))).toEqual([
      [{ paso: 'core.roles', empresaId: 'e1', codigo: null }, 'Falló un paso de la guía'],
    ]);
  });
});
