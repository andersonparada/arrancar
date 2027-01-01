import { describe, expect, it } from 'vitest';
import type { Certificador, Conexion } from '../servicios/conexiones.api';
import {
  accionesDe,
  confirmacionDe,
  credencialesEscritas,
  edicionDe,
  nuevaEdicion,
  pasoTrasElegir,
} from './edicion-de-conexion';

const conLlave: Certificador = {
  clave: 'uno',
  nombre: 'Uno',
  aprobadoParaOperacion: false,
  credenciales: [{ campo: 'llave', etiqueta: 'Llave', ayuda: '', secreto: true }],
};

const conexion = (cambios: Partial<Conexion> = {}): Conexion => ({
  id: 'c1',
  nombre: 'La mía',
  certificador: 'uno',
  certificadorNombre: 'Uno',
  uso: 'pruebas',
  esDePractica: false,
  estado: 'borrador',
  probadaEn: null,
  resultadoDeLaPrueba: null,
  fechaDelContrato: null,
  detenidaEn: null,
  motivoDeDetencion: null,
  admiteFacturaDePrueba: false,
  credenciales: [{ campo: 'llave', guardada: false, cambiadaEn: null, cambiadaPor: null }],
  ...cambios,
});

describe('asistente de conexión', () => {
  it('con un solo certificador lo trae elegido', () => {
    expect(nuevaEdicion([conLlave])).toMatchObject({ certificador: 'uno', nombre: 'Uno', paso: 'certificador' });
    expect(nuevaEdicion([conLlave, conLlave]).certificador).toBe('');
  });

  it('pide datos solo si el certificador los pide, y retoma donde iba', () => {
    expect(pasoTrasElegir(conLlave)).toBe('datos');
    expect(pasoTrasElegir({ ...conLlave, credenciales: [] })).toBe('probar');
    expect(edicionDe(conexion()).paso).toBe('datos');
    const guardada = { campo: 'llave', guardada: true, cambiadaEn: null, cambiadaPor: null };
    expect(edicionDe(conexion({ credenciales: [guardada] })).paso).toBe('probar');
  });

  it('manda solo lo escrito', () => {
    expect(credencialesEscritas({ llave: ' abc ', usuario: '  ' })).toEqual({ llave: 'abc' });
  });

  it('activar solo aparece tras una prueba que respondió, y lo cerrado no ofrece nada', () => {
    expect(accionesDe(conexion())).toEqual(['configurar', 'cerrar']);
    expect(accionesDe(conexion({ resultadoDeLaPrueba: 'correcta' }))).toContain('activar');
    expect(accionesDe(conexion({ estado: 'activa' }))).toEqual(['configurar', 'retirar', 'cerrar']);
    expect(accionesDe(conexion({ estado: 'cerrada' }))).toEqual([]);
  });

  it('ofrece reanudar lo detenido y la factura de prueba donde el servidor la admite', () => {
    const detenida = conexion({ estado: 'activa', detenidaEn: '2026-12-28T15:00:00Z', admiteFacturaDePrueba: true });

    expect(accionesDe(detenida)).toEqual(['reanudar', 'configurar', 'retirar', 'cerrar', 'factura_de_prueba']);
    expect(accionesDe(conexion({ estado: 'cerrada', detenidaEn: '2026-12-28T15:00:00Z' }))).toEqual([]);
  });
});

describe('la confirmación del cambio de estado', () => {
  it('al cerrar recuerda las notas sin decidir y solo entonces', () => {
    expect(confirmacionDe(conexion({ notasSinDecidir: 2 }), 'cerrar').mensaje).toContain('Hay 2 notas');
    expect(confirmacionDe(conexion({ notasSinDecidir: 2 }), 'retirar').mensaje).not.toContain('nota');
    expect(confirmacionDe(conexion(), 'cerrar').mensaje).not.toContain('nota');
  });
});
