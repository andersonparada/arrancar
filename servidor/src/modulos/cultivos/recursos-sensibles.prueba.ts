import { describe, expect, it } from 'vitest';
import { FiltroDeAuditoriaSensible } from '../core/bitacora/aplicacion/filtro-de-auditoria-sensible.js';
import { RECURSOS_SENSIBLES_DE_CULTIVOS } from './recursos-sensibles.js';

const filtro = new FiltroDeAuditoriaSensible({
  permisoDe: (recurso) => RECURSOS_SENSIBLES_DE_CULTIVOS.find((r) => r.recurso === recurso)?.permisoParaVer,
  ocultaExistencia: () => false,
  exigeVerTodo: () => false,
});

describe('la auditoría de una compra ya contada', () => {
  const entrada = { recurso: 'cultivos.compras-ya-contadas', anterior: { monto: '800.00' }, motivo: 'Q800 de fletes' };

  it('sin ver costos sale sin montos ni motivo', () => {
    expect(filtro.filtrar([entrada], new Set(['cultivos.asignaciones.ver']))).toEqual([
      { ...entrada, anterior: null, motivo: null },
    ]);
    expect(filtro.filtrar([entrada], new Set(['cultivos.costos.ver']))).toEqual([entrada]);
  });
});
