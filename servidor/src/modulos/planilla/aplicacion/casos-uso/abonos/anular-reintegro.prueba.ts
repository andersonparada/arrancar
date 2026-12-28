import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import type { AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { AnularReintegro } from './anular-reintegro.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';

/** Lo que Bancos responde cuando el cheque ya se cobró o el movimiento está conciliado. */
class ChequeCobrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'cheque_cobrado';

  constructor() {
    super('El cheque ya se cobró');
  }
}

const operador = { empresaId: 'e', usuarioId: 'u' } as Operador;
const vista: VistaDeDescuentos = { verMontos: true, verEmbargos: true, pagarAnticipos: true, condonarAnticipos: true };
const DESCUENTO_ID = '0197c0a0-0000-7000-8000-000000000001';
const DATOS = { descuentoId: DESCUENTO_ID, reintegroId: 'r1', motivo: 'Se registró dos veces', vista };

const descuento = (cambios: Partial<DescuentoDto> = {}) =>
  ({
    id: DESCUENTO_ID,
    clase: 'anticipo',
    estado: 'vigente',
    saldo: '100.00',
    montoTotal: '200.00',
    ...cambios,
  }) as DescuentoDto;

const reintegro = {
  id: 'r1',
  descuentoId: DESCUENTO_ID,
  tipo: 'reintegro',
  estado: 'vigente',
  forma: 'cheque',
  montoCentavos: 3_000,
  novedadId: null,
  movimientoId: 'mov',
} as AbonoRegistrado;

function armar(cambios: { dto?: DescuentoDto; condonado?: boolean; banco?: () => Promise<unknown> } = {}) {
  const anulados: string[] = [];
  const publicados: { datos: object }[] = [];
  const dependencias = {
    devoluciones: { ajustarCierre: () => Promise.resolve(null) },
    unidadDeTrabajo: { ejecutar: (_: Operador, accion: () => Promise<unknown>) => accion() },
    auditoria: { registrar: async () => undefined },
    descuentos: { bloquear: async () => ({}) as DescuentoProgramado, guardar: async () => undefined },
    consultas: {
      obtener: async () => cambios.dto ?? descuento(),
      terceroDelTrabajador: async () => 't',
      beneficiarioAcreditado: async () => null,
    },
    abonos: { bloquear: async () => reintegro, anular: async (id: string) => void anulados.push(id) },
    condonaciones: { hayPosteriorA: async () => cambios.condonado ?? false },
    novedadesDeDescuentos: { laPagoUnaPlanilla: async () => false, retirar: async () => undefined },
    bancos: {
      anularMovimiento: cambios.banco ?? (async () => ({ forma: 'sin_inverso', fechaDelInverso: null })),
      cuentaDelMovimiento: async () => null,
    },
    reloj: { hoy: async () => '2026-12-21' },
    periodos: { estadoDe: async () => ({ abierta: true, primerDiaAbierto: null, definitiva: false }) },
    eventos: { publicar: async (eventos: { datos: object }[]) => void publicados.push(...eventos) },
  } as unknown as DependenciasDeReintegros;
  return { caso: new AnularReintegro(dependencias), anulados, publicados };
}

describe('anular un reintegro', () => {
  it.each([
    ['reintegro_de_descuento_anulado', { dto: descuento({ estado: 'anulado' }) }],
    ['reintegro_ya_condonado', { condonado: true }],
  ])('rechaza con %s', async (codigo, cambios) => {
    const { caso, anulados } = armar(cambios);

    await expect(caso.ejecutar(operador, DATOS)).rejects.toMatchObject({ codigo });
    expect(anulados).toEqual([]);
  });

  it('si Bancos no puede revertirlo, no se anula y dice el motivo de Bancos', async () => {
    const { caso, anulados } = armar({
      banco: async () => {
        throw new ChequeCobrado();
      },
    });

    const intento = caso.ejecutar(operador, DATOS);

    await expect(intento).rejects.toMatchObject({ codigo: 'reintegro_sin_reversa_en_bancos' });
    await expect(intento).rejects.toThrow(/El cheque ya se cobró/);
    expect(anulados).toEqual([]);
  });

  it('informa a Contabilidad que Bancos lo anuló sin movimiento inverso', async () => {
    const { caso, publicados } = armar();

    await caso.ejecutar(operador, DATOS);

    expect(publicados[0]?.datos).toMatchObject({ anulacionEnBancos: 'sin_inverso', fechaDeAnulacion: '2026-12-21' });
  });

  it.each(['planilla', 'abono', 'manual', 'finiquito', 'condonacion'])(
    'un descuento terminado por %s (con la condonación antes) lo permite',
    async () => {
      const { caso, anulados } = armar({ dto: descuento({ estado: 'terminado' }) });

      await caso.ejecutar(operador, DATOS);

      expect(anulados).toEqual(['r1']);
    },
  );

  it.each([
    ['saldo negativo', descuento({ saldo: '-30.00' })],
    [
      'embargo sin monto total',
      descuento({
        clase: 'embargo_comun',
        saldo: null,
        montoTotal: null,
        orden: { referencia: 'EMB-0000000A' } as DescuentoDto['orden'],
      }),
    ],
    [
      'embargo con total, sin saldo negativo a la vista',
      descuento({
        clase: 'embargo_comun',
        saldo: '0.00',
        montoTotal: '100.00',
        descontado: '150.00',
        abonado: '0.00',
        reintegrado: '20.00',
        orden: { referencia: 'EMB-0000000A' } as DescuentoDto['orden'],
      }),
    ],
  ])('avisa que queda dinero sin devolver con %s', async (_, dto) => {
    const { caso } = armar({ dto });

    const resultado = await caso.ejecutar(operador, DATOS);

    expect(resultado.advertencias).toEqual([
      { codigo: 'cobrado_de_mas_sin_devolver', detalle: expect.stringContaining('Q30.00') },
    ]);
  });
});
