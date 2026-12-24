import { sinSegundaPersona } from '../embargos/solicitudes-en-memoria.soporte.js';
import { describe, expect, it } from 'vitest';
import { ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { AnularDescuento, type DependenciasDeAnulacion } from './anular-descuento.js';
import { AnticipoSinReversaEnBancos } from './errores-de-anticipos.js';

/** Lo que Bancos rechaza cuando el movimiento ya está conciliado. */
class CuentaConciliada extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_conciliado';

  constructor() {
    super('La cuenta está conciliada hasta el 31/12/2026');
  }
}

const operador = { empresaId: 'e', usuarioId: 'u' } as Operador;
const vista: VistaDeDescuentos = { verMontos: true, verEmbargos: false, pagarAnticipos: true, condonarAnticipos: true };
const ID = '0197c0a0-0000-7000-8000-000000000001';
const MOTIVO = 'Se entregó por error al trabajador';

const dto = {
  id: 'd1',
  clase: 'anticipo',
  saldo: '300.00',
  formaDePago: 'transferencia',
  movimientoId: 'mov',
  montoTotal: '300.00',
  trabajadorId: 't',
  registradoPor: 'otro',
  pagadoPor: 'otro',
  estado: 'vigente',
} as DescuentoDto;

function armar(
  bancos: () => Promise<{ forma: 'con_inverso'; fechaDelInverso: string | null }>,
  estado: { descuento?: Partial<DescuentoDto>; condonado?: boolean } = {},
) {
  const guardados: string[] = [];
  const dependencias = {
    unidadDeTrabajo: { ejecutar: (_: Operador, accion: () => Promise<unknown>) => accion() },
    auditoria: { registrar: async (entrada: { accion: string }) => void guardados.push(entrada.accion) },
    descuentos: {
      bloquear: async () =>
        ({ anular: () => undefined, instantanea: () => ({ clase: 'anticipo' }) }) as unknown as DescuentoProgramado,
      guardar: async () => undefined,
    },
    consultas: { obtener: async () => ({ ...dto, ...estado.descuento }), tieneAplicaciones: async () => false },
    condonaciones: { hayDe: async () => estado.condonado ?? false },
    entregas: { vigenteDe: async () => null },
    solicitudes: sinSegundaPersona(),
    bancos: { anularMovimiento: bancos },
    reloj: { hoy: async () => '2026-12-15' },
    periodos: { estadoDe: async () => ({ abierta: true, primerDiaAbierto: null, definitiva: false }) },
    eventos: { publicar: async () => undefined },
    politicas: { separacionDeFunciones: async () => 'avisar' },
  } as unknown as DependenciasDeAnulacion;
  return { caso: new AnularDescuento(dependencias), guardados };
}

describe('anular un anticipo pagado por Bancos', () => {
  it('si Bancos no puede revertir el movimiento, no se anula y el mensaje indica terminarlo con saldo', async () => {
    const { caso, guardados } = armar(async () => {
      throw new CuentaConciliada();
    });

    const intento = caso.ejecutar(operador, { descuentoId: ID, motivo: MOTIVO, vista });

    await expect(intento).rejects.toBeInstanceOf(AnticipoSinReversaEnBancos);
    await expect(intento).rejects.toThrow(/Termínelo con saldo/);
    expect(guardados).toEqual([]);
  });

  it('un fallo que no es una regla de Bancos se propaga tal cual', async () => {
    const { caso } = armar(async () => {
      throw new Error('red caída');
    });

    await expect(caso.ejecutar(operador, { descuentoId: ID, motivo: MOTIVO, vista })).rejects.toThrow('red caída');
  });
});

describe('un anticipo pagado por Bancos con dinero ya devuelto o perdonado', () => {
  const sinLlamarABancos = async (): Promise<never> => {
    throw new Error('no debe tocar Bancos');
  };

  it.each([
    [{ descuento: { abonado: '200.00' } }, 'anticipo_con_abonos', /registre un abono por lo que falta/],
    [{ descuento: { reintegrado: '20.00' } }, 'anticipo_con_reintegros', /reintegros vigentes/],
    [{ condonado: true }, 'anticipo_con_condonacion', /ya se condonó/],
  ])('con %o no se anula', async (estado, codigo, mensaje) => {
    const { caso, guardados } = armar(sinLlamarABancos, estado);

    const intento = caso.ejecutar(operador, { descuentoId: ID, motivo: MOTIVO, vista });

    await expect(intento).rejects.toMatchObject({ codigo });
    await expect(intento).rejects.toThrow(mensaje);
    expect(guardados).toEqual([]);
  });
});
