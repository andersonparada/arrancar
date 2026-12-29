import { describe, expect, it } from 'vitest';
import {
  datosDeLaForma,
  edicionDeFormaConCertificador,
  erroresDeLaForma,
  opcionesDeConexion,
} from './edicion-de-forma-con-certificador';

const conexion = (id: string, nombre: string, { estado = 'activa', uso = 'operacion' } = {}) => ({
  id,
  nombre,
  certificadorNombre: 'Simulador',
  uso,
  estado,
  esDePractica: true,
});

describe('forma con certificador', () => {
  it('la nueva pide nombre, conexión y establecimiento', () => {
    expect(Object.keys(erroresDeLaForma(edicionDeFormaConCertificador()))).toEqual([
      'nombre',
      'conexionId',
      'localidadId',
    ]);
  });

  it('manda los datos sin lo que es de la pantalla', () => {
    const datos = datosDeLaForma({ ...edicionDeFormaConCertificador(), nombre: ' Caja ' });
    expect(datos.nombre).toBe('Caja');
    expect(datos).not.toHaveProperty('abierta');
    expect(datos).not.toHaveProperty('activa');
  });

  it('ofrece las conexiones activas de operación, por nombre, y la que ya tenía', () => {
    const conexiones = [
      conexion('2', 'Zeta'),
      conexion('1', 'Alfa'),
      conexion('3', 'Vieja', { estado: 'cerrada' }),
      conexion('4', 'Ensayo', { uso: 'pruebas' }),
    ];
    expect(opcionesDeConexion(conexiones, '').map((una) => una.valor)).toEqual(['1', '2']);
    expect(opcionesDeConexion(conexiones, '3').map((una) => una.valor)).toEqual(['1', '3', '2']);
  });
});
