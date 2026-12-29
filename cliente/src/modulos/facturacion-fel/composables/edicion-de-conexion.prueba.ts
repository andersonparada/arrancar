import { describe, expect, it } from 'vitest';
import type { Certificador, Conexion } from '../servicios/conexiones.api';
import { accionesDe, credencialesEscritas, edicionDe, nuevaEdicion, pasoTrasElegir } from './edicion-de-conexion';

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
});
