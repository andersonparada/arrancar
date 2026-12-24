import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AbonaQuienRegistroOPago, AnulaQuienAbono } from '../../../dominio/abonos/errores-de-abono.js';
import type { ConflictoDeAbono } from '../../../dominio/abonos/separacion-de-funciones-del-abono.js';
import { aplicarSeparacionDelAbono } from './separacion-del-abono.js';

const OPERADOR = { usuarioId: 'u-1' } as Operador;
const AL_ABONAR: ConflictoDeAbono = { codigo: 'abona_quien_registro_o_pago', otras: { registroElDescuento: 'u-1' } };
const AL_ANULAR: ConflictoDeAbono = { codigo: 'anula_quien_abono', otras: { registroElAbono: 'u-1' } };

function dependencias(separacion: 'bloquear' | 'avisar') {
  const registrar = vi.fn().mockResolvedValue(undefined);
  return {
    registrar,
    dependencias: {
      auditoria: { registrar },
      politicas: { separacionDeFunciones: vi.fn().mockResolvedValue(separacion) },
    },
  };
}

const aplicar = (separacion: 'bloquear' | 'avisar', conflicto: ConflictoDeAbono | null) => {
  const { dependencias: d, registrar } = dependencias(separacion);
  const resultado = aplicarSeparacionDelAbono(d, {
    operador: OPERADOR,
    descuentoId: 'd-1',
    conflicto,
    motivo: 'Motivo',
  });
  return { resultado, registrar };
};

describe('aplicarSeparacionDelAbono', () => {
  it.each(['avisar', 'bloquear'] as const)('sin conflicto no avisa ni deja rastro con %s', async (valor) => {
    const { resultado, registrar } = aplicar(valor, null);

    expect(await resultado).toEqual([]);
    expect(registrar).not.toHaveBeenCalled();
  });

  it('con bloquear rechaza según el conflicto y no deja rastro', async () => {
    const abonar = aplicar('bloquear', AL_ABONAR);
    const anular = aplicar('bloquear', AL_ANULAR);

    await expect(abonar.resultado).rejects.toBeInstanceOf(AbonaQuienRegistroOPago);
    await expect(anular.resultado).rejects.toBeInstanceOf(AnulaQuienAbono);
    expect(abonar.registrar).not.toHaveBeenCalled();
  });

  // Por HTTP soporte ya no llega aquí (SOP-1); la regla se conserva como segunda defensa.
  it('tampoco exime a soporte', async () => {
    const { dependencias: d } = dependencias('bloquear');
    const operador = { ...OPERADOR, esSuperacceso: true } as Operador;

    const resultado = aplicarSeparacionDelAbono(d, { operador, descuentoId: 'd-1', conflicto: AL_ABONAR, motivo: 'M' });

    await expect(resultado).rejects.toBeInstanceOf(AbonaQuienRegistroOPago);
  });

  it('con avisar devuelve el aviso y deja la entrada autorizar con los dos usuarios', async () => {
    const { resultado, registrar } = aplicar('avisar', AL_ANULAR);

    expect((await resultado).map((aviso) => aviso.codigo)).toEqual(['anula_quien_abono']);
    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        accion: 'autorizar',
        registroId: 'd-1',
        motivo: 'Motivo',
        anterior: { conflicto: 'anula_quien_abono', usuarioId: 'u-1', registroElAbono: 'u-1' },
      }),
    );
  });
});
