import { describe, expect, it } from 'vitest';
import { datosDelDescuento } from './edicion-de-descuento';
import { nueva } from './edicion-de-descuento.soporte';

describe('el papel de la cuota sindical o de cooperativa', () => {
  const papel = { clase: 'cuota_sindical', cuota: '25', constanciaNumero: 'A-1' } as const;

  it('manda la solicitud salvo que se elija la autorización de la persona', () => {
    expect(datosDelDescuento(nueva(papel)).constanciaTipo).toBe('solicitud_del_sindicato');
    expect(datosDelDescuento(nueva({ ...papel, constanciaTipo: 'autorizacion_del_trabajador' })).constanciaTipo).toBe(
      'autorizacion_del_trabajador',
    );
  });

  it('manda el concepto solo si se eligió uno', () => {
    expect(datosDelDescuento(nueva(papel))).not.toHaveProperty('conceptoId');
    expect(datosDelDescuento(nueva({ ...papel, conceptoId: 'c9' })).conceptoId).toBe('c9');
  });
});
