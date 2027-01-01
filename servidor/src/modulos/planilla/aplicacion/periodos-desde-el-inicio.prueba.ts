import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { PeriodoAnteriorAlInicio } from '../dominio/periodo-anterior-al-inicio.js';
import { PeriodosDesdeElInicio } from './periodos-desde-el-inicio.js';

const vacaciones = { tipo: 'vacaciones' as const, hasta: '2026-12-20', fechaDeDevengo: '2026-12-01' };

const con = (fechaDeInicio: string | null) =>
  new PeriodosDesdeElInicio({
    cargaInicial: { obtener: async () => ({ fechaDeInicio, cerrada: false }) },
    modulos: { activosPara: async () => new Set(['planilla']) },
  });

describe('exigir el período desde el inicio', () => {
  it('rechaza el terminado antes y deja pasar lo demás', async () => {
    await expect(con('2027-01-01').exigir(operadorDePrueba(), vacaciones)).rejects.toThrow(PeriodoAnteriorAlInicio);
    await expect(con('2026-12-15').exigir(operadorDePrueba(), vacaciones)).resolves.toBeUndefined();
    await expect(con(null).exigir(operadorDePrueba(), vacaciones)).resolves.toBeUndefined();
  });
});
