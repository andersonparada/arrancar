import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import { registrarCondonacion, type DependenciasDeCondonacion } from './registrar-condonacion.js';

describe('registrarCondonacion', () => {
  it('ubica el ingreso afecto ya guardada la condonación: su fecha depende del descuento (§37.31, 4)', async () => {
    const pasos: string[] = [];
    const dependencias = {
      condonaciones: { agregar: async () => void pasos.push('condonacion') },
      novedadesDeDescuentos: {
        agregar: async () => (pasos.push('novedades'), ['ingreso', 'aplicada']),
        ubicar: async (_: Operador, trabajadorId: string) => void pasos.push(`ubicar ${trabajadorId}`),
      },
      politicas: { tratamientoDeCondonacion: async () => 'ingreso_afecto_en_planilla' },
      reloj: { hoy: async () => '2026-05-01' },
      eventos: { publicar: async () => undefined },
      consultas: { terceroDelTrabajador: async () => 'tercero' },
    } as unknown as DependenciasDeCondonacion;
    const antes = { id: 'd', clase: 'anticipo', saldo: '100.00', trabajadorId: 't' } as DescuentoDto;

    await registrarCondonacion(dependencias, {
      operador: { empresaId: '0197c0a0-0000-7000-8000-000000000001', usuarioId: 'u' } as Operador,
      antes,
      origen: 'terminar',
      motivo: 'Se le perdona',
      montoCentavos: 10_000,
    });

    expect(pasos).toEqual(['novedades', 'condonacion', 'ubicar t']);
  });
});
