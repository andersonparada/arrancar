import { describe, expect, it } from 'vitest';
import { exigirMotivoDeAnulacion, exigirQueNoSeaSoporte, exigirQuienPuedeResolver } from './resolver.js';

const resolver = (cambios: Partial<Parameters<typeof exigirQuienPuedeResolver>[0]>) =>
  exigirQuienPuedeResolver({
    usuarioId: 'ana',
    solicitadaPor: 'ana',
    conPermisoDeResolver: ['ana'],
    motivo: null,
    ...cambios,
  });

describe('quién resuelve una solicitud', () => {
  it('otra persona resuelve sin decir nada y no queda como autoaprobada', () => {
    expect(resolver({ usuarioId: 'beto' })).toBe(false);
  });

  it('quien facturó no resuelve lo suyo si otra persona tiene el permiso', () => {
    expect(() => resolver({ conPermisoDeResolver: ['ana', 'beto'], motivo: 'Ya revisé' })).toThrow(
      expect.objectContaining({ codigo: 'no_resuelve_lo_propio' }),
    );
  });

  it('si nadie más puede, resuelve con motivo y queda autoaprobada', () => {
    expect(() => resolver({})).toThrow(expect.objectContaining({ codigo: 'motivo_obligatorio' }));
    expect(resolver({ motivo: 'Ya revisé' })).toBe(true);
  });

  it('soporte no actúa por la empresa, salvo en la de práctica', () => {
    const soporte = { esSuperacceso: true };

    expect(() => exigirQueNoSeaSoporte(soporte, { esDePractica: false })).toThrow(
      expect.objectContaining({ codigo: 'soporte_no_actua_por_la_empresa' }),
    );
    expect(() => exigirQueNoSeaSoporte(soporte, { esDePractica: true })).not.toThrow();
    expect(() => exigirQueNoSeaSoporte({ esSuperacceso: false }, { esDePractica: false })).not.toThrow();
  });

  it.each(['', '   ', 'x'.repeat(256)])('el motivo de anulación %j no sirve', (motivo) => {
    expect(() => exigirMotivoDeAnulacion(motivo)).toThrow(expect.objectContaining({ codigo: 'motivo_no_valido' }));
  });
});
