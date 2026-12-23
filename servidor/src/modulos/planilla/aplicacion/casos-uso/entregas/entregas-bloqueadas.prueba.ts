import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import { entregasBloqueadas } from '../retiros/separacion-de-entregas.js';
import { registroYPaga, type DependenciasDeEntregas } from './dependencias-de-entregas.js';

const operador = { usuarioId: 'quien' } as Operador;
const retiro = (custodio: string) =>
  ({
    forma: 'cheque',
    custodio: 'Caja',
    montoCentavos: 50_000,
    fecha: '2026-07-15',
    movimientoId: 'm',
    custodioUsuarioId: custodio,
  }) as unknown as RetiroDePlanilla;
const anticipo = (registradoPor: string) => ({ registradoPor }) as DescuentoDto;

function dependencias({ aplica = false, valor = 'avisar', activo = true } = {}) {
  const preguntas: unknown[] = [];
  const deps = {
    bancos: {
      estaActivo: async () => activo,
      evaluarAprobacion: async (_: Operador, pago: unknown) => (preguntas.push(pago), { aplica, aprobadores: 1 }),
    },
    politicasDeAnticipos: { separacionDeFunciones: async () => valor },
  } as unknown as DependenciasDeEntregas;
  return { deps, preguntas };
}

describe('entregasBloqueadas', () => {
  it('pregunta a Bancos con los datos del retiro, sin contar su propio movimiento', async () => {
    const { deps, preguntas } = dependencias({ aplica: true });

    expect(await entregasBloqueadas(deps, operador, retiro('c'))).toBe(true);
    expect(preguntas).toEqual([
      { tipo: 'cheque', beneficiario: 'Caja', montoCentavos: 50_000, fecha: '2026-07-15', excluirMovimientoId: 'm' },
    ]);
  });

  it('sin aprobación de Bancos manda la separación de funciones de los anticipos', async () => {
    expect(await entregasBloqueadas(dependencias().deps, operador, retiro('c'))).toBe(false);
    expect(await entregasBloqueadas(dependencias({ valor: 'bloquear' }).deps, operador, retiro('c'))).toBe(true);
    const sinBancos = dependencias({ aplica: true, activo: false });
    expect(await entregasBloqueadas(sinBancos.deps, operador, retiro('c'))).toBe(false);
    expect(sinBancos.preguntas).toEqual([]);
  });
});

describe('registroYPaga', () => {
  interface Caso {
    registrado: string;
    custodio: string;
    accion: 'asignar' | 'entregar';
    aplica: boolean;
  }
  const pedir = ({ registrado, custodio, accion, aplica }: Caso) =>
    registroYPaga(dependencias({ aplica }).deps, {
      operador,
      antes: anticipo(registrado),
      retiro: retiro(custodio),
      accion,
    });

  it('a otra persona no la detiene ni pregunta', async () => {
    expect(await pedir({ registrado: 'otra', custodio: 'c', accion: 'asignar', aplica: true })).toBe(false);
  });

  it('con Bancos pidiendo aprobación, quien registró no asigna ni entrega', async () => {
    await expect(pedir({ registrado: 'quien', custodio: 'c', accion: 'asignar', aplica: true })).rejects.toMatchObject({
      codigo: 'quien_registro_no_paga_el_anticipo',
    });
    await expect(
      pedir({ registrado: 'quien', custodio: 'quien', accion: 'entregar', aplica: true }),
    ).rejects.toMatchObject({
      codigo: 'custodio_registro_el_anticipo',
    });
    await expect(
      pedir({ registrado: 'otra', custodio: 'otra', accion: 'asignar', aplica: true }),
    ).rejects.toMatchObject({
      codigo: 'custodio_registro_el_anticipo',
    });
  });

  it('sin bloqueo, dice que hay conflicto para avisar', async () => {
    expect(await pedir({ registrado: 'quien', custodio: 'c', accion: 'entregar', aplica: false })).toBe(true);
  });
});
