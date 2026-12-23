import { describe, expect, it } from 'vitest';
import type { LineaDeAjuste } from '../../servicios/ajustes.api';
import { correccionDe, erroresDeCorreccion, nombresQueComparten } from './correccion-de-soporte';
import { botonesDeSoporte, erroresEnEspera, esperaDe } from './soporte-mientras-espera';
import { ayudaDeCausa, ayudaDelNumeroDeSoporte, pasosDeCausaEquivocada } from './textos-de-ajuste';

const linea = (datos: object = {}) =>
  ({
    cantidad: '-1.0000',
    causa: 'robo_o_hurto',
    soporteNumero: null,
    soporteFecha: null,
    conSoporte: null,
    comparteArchivoCon: [],
    ...datos,
  }) as unknown as LineaDeAjuste;

const acciones = (estado: 'por_aprobar' | 'aprobado' | 'anulado', origen: 'manual' | 'conteo', datos = {}) =>
  botonesDeSoporte({ estado, origen }, linea(datos)).map((boton) => boton.accion);

describe('acciones del soporte de un faltante', () => {
  it('dependen del estado del ajuste y de si nació de un conteo', () => {
    expect(acciones('por_aprobar', 'manual')).toEqual(['numero']);
    // En un inventario físico quien solo registra también anota el número.
    expect(acciones('por_aprobar', 'conteo')).toEqual(['numero', 'conteo']);
    const [numero] = botonesDeSoporte({ estado: 'por_aprobar', origen: 'conteo' }, linea());
    expect(numero!.permiso).toBe('inventarios.ajustes.crear');
    expect(acciones('aprobado', 'manual', { conSoporte: false })).toEqual(['completar']);
    expect(acciones('aprobado', 'manual', { conSoporte: true })).toEqual(['corregir', 'dejar']);
    expect(acciones('anulado', 'manual', { conSoporte: true })).toEqual([]);
    expect(acciones('por_aprobar', 'manual', { cantidad: '1.0000' })).toEqual([]);
  });

  it('corregir pide motivo y algún cambio; dejar sin soporte, solo el motivo', () => {
    const con = linea({ soporteNumero: 'A-1' });
    expect(Object.keys(erroresDeCorreccion(correccionDe(con, 'corregir')))).toEqual(['motivo', 'soporteNumero']);
    expect(Object.keys(erroresDeCorreccion(correccionDe(con, 'dejar')))).toEqual(['motivo']);
    const cambiada = { ...correccionDe(con, 'corregir'), numero: 'A-2', motivo: 'Mal escrito' };
    expect(erroresDeCorreccion(cambiada)).toEqual({});
  });

  it('nombra las líneas que comparten el archivo por su posición', () => {
    const lineas = [linea({ articuloNombre: 'Maíz' }), linea({ articuloNombre: 'Frijol' })];
    expect(nombresQueComparten(linea({ comparteArchivoCon: [2] }), lineas)).toEqual(['Frijol']);
  });

  it('mientras espera, la fecha o el archivo sin número no se aceptan', () => {
    const edicion = { ...esperaDe(linea(), 'numero'), fecha: '2026-12-01' };
    expect(Object.keys(erroresEnEspera(edicion))).toEqual(['soporteNumero']);
    expect(erroresEnEspera({ ...edicion, numero: 'A-1' })).toEqual({});
  });

  it('sin débito fiscal las ayudas no hablan del IVA', () => {
    expect(ayudaDeCausa('caso_fortuito', false)).not.toContain('IVA');
    expect(ayudaDeCausa('caso_fortuito', true)).toContain('IVA');
    expect(ayudaDeCausa('sin_causa_exceptuada', false)).toBeUndefined();
    expect(ayudaDelNumeroDeSoporte(false)).not.toContain('IVA');
    expect(pasosDeCausaEquivocada(false).join(' ')).not.toContain('IVA');
  });
});
