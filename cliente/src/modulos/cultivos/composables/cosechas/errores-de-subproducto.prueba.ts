import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { mensajeDeSubproductoTrasCierre } from './errores-de-subproducto';

const error = (codigo: string, mensaje: string) => new ErrorApi(409, { codigo, mensaje });

describe('mensaje de un subproducto rechazado tras el cierre', () => {
  it('devuelve el texto del servidor tal como llega', () => {
    const texto = 'El ciclo ya no recibe subproductos: se podía anotar hasta el 15/03/2027.';
    expect(mensajeDeSubproductoTrasCierre(error('subproducto_fuera_de_ventana', texto))).toBe(texto);
    expect(mensajeDeSubproductoTrasCierre(error('subproducto_importante_tras_cierre', 'Vale más del 10 %'))).toBe(
      'Vale más del 10 %',
    );
  });

  it('muestra tal cual el rechazo por falta del enlace contable de otros ingresos', () => {
    const texto = 'Enlace la cuenta de otros ingresos en Contabilidad antes de anotar esta cosecha.';
    expect(mensajeDeSubproductoTrasCierre(error('otros_ingresos_sin_enlace', texto))).toBe(texto);
  });

  it('ignora los demás errores', () => {
    expect(mensajeDeSubproductoTrasCierre(error('carencia', 'x'))).toBeNull();
    expect(mensajeDeSubproductoTrasCierre(new Error('x'))).toBeNull();
  });
});
