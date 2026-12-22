import { describe, expect, it } from 'vitest';
import { QuienRegistroOPagoNoCondona } from '../../../dominio/errores-de-descuento.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { anteriorConSaldoCondonado, anularCondona, exigirCondonacionPermitida, saldoCondonado } from './condonacion.js';
import { CondonarSinPermiso } from './errores-de-anticipos.js';

const dto = (cambios: Partial<DescuentoDto> = {}): DescuentoDto =>
  ({
    clase: 'anticipo',
    saldo: '150.00',
    registradoPor: 'registra',
    pagadoPor: 'paga',
    ...cambios,
  }) as DescuentoDto;

const vista = (condonarAnticipos: boolean): VistaDeDescuentos => ({
  verMontos: true,
  verEmbargos: false,
  pagarAnticipos: false,
  condonarAnticipos,
});

const exigir = (datos: {
  descuento: DescuentoDto;
  condona: boolean;
  usuario: string;
  separacion: 'bloquear' | 'avisar';
}) =>
  exigirCondonacionPermitida({
    descuento: datos.descuento,
    vista: vista(datos.condona),
    usuarioId: datos.usuario,
    separacion: async () => datos.separacion,
    tratamiento: async () => 'solo_avisar',
  });

describe('saldo condonado', () => {
  it('solo cuenta en anticipos y deudas con el patrono con saldo', () => {
    expect(saldoCondonado(dto())).toBe(15_000);
    expect(saldoCondonado(dto({ clase: 'deuda_con_el_patrono' }))).toBe(15_000);
    expect(saldoCondonado(dto({ clase: 'prestamo_de_tercero' }))).toBe(0);
    expect(saldoCondonado(dto({ saldo: '0.00' }))).toBe(0);
    expect(saldoCondonado(dto({ saldo: null }))).toBe(0);
  });
});

describe('condonar un saldo', () => {
  const base = { descuento: dto(), condona: true, usuario: 'otra', separacion: 'bloquear' as const };

  it('sin saldo no se pide nada', async () => {
    await expect(exigir({ ...base, descuento: dto({ saldo: '0.00' }), condona: false })).resolves.toEqual([]);
  });

  it('con saldo pide el permiso de condonar, con cualquier valor de la variable', async () => {
    for (const separacion of ['bloquear', 'avisar'] as const) {
      await expect(exigir({ ...base, condona: false, separacion })).rejects.toThrow(CondonarSinPermiso);
    }
  });

  it('otra persona con el permiso condona con el aviso de que puede ser salario', async () => {
    const avisos = await exigir(base);

    expect(avisos.map((a) => a.codigo)).toEqual(['condonacion_puede_ser_salario']);
    expect(avisos[0]?.detalle).toContain('IGSS e ISR');
  });

  it.each(['registra', 'paga'])('con bloquear no condona quien %s el anticipo', async (usuario) => {
    await expect(exigir({ ...base, usuario })).rejects.toThrow(QuienRegistroOPagoNoCondona);
  });

  it.each(['registra', 'paga'])('con avisar condona quien %s el anticipo, con aviso', async (usuario) => {
    const avisos = await exigir({ ...base, usuario, separacion: 'avisar' });

    expect(avisos.map((a) => a.codigo)).toEqual(['condona_quien_registro', 'condonacion_puede_ser_salario']);
  });
});

describe('condonar una deuda por daños', () => {
  it('el aviso agrega que aceptada o sentenciada se parece más a un beneficio', async () => {
    const descuento = dto({ clase: 'deuda_con_el_patrono', subtipoDeDeuda: 'danos' });

    const avisos = await exigir({ descuento, condona: true, usuario: 'otra', separacion: 'bloquear' });

    expect(avisos[0]?.detalle).toContain('beneficio');
  });
});

describe('saldo desconocido: se falla cerrado (§31.6 2)', () => {
  const sinTotal = dto({ clase: 'deuda_con_el_patrono', saldo: null });
  const base = { descuento: sinTotal, condona: true, usuario: 'otra', separacion: 'bloquear' as const };

  it('terminar o anular una deuda sin saldo conocido pide el permiso de condonar', async () => {
    await expect(exigir({ ...base, condona: false })).rejects.toThrow(CondonarSinPermiso);
  });

  it('aplica la separación de funciones', async () => {
    await expect(exigir({ ...base, usuario: 'registra' })).rejects.toThrow(QuienRegistroOPagoNoCondona);
    const avisos = await exigir({ ...base, usuario: 'registra', separacion: 'avisar' });

    expect(avisos.map((a) => a.codigo)).toEqual(['condona_quien_registro', 'condonacion_puede_ser_salario']);
  });

  it('la auditoría lleva saldoDesconocido y no inventa el saldo condonado', () => {
    const anterior = anteriorConSaldoCondonado(sinTotal);

    expect(anterior).toMatchObject({ saldoDesconocido: true });
    expect(anterior).not.toHaveProperty('saldoCondonadoCentavos');
    expect(anteriorConSaldoCondonado(dto({ saldo: '0.00' }))).not.toHaveProperty('saldoDesconocido');
  });

  it('completar el monto al editar no es condonar', async () => {
    const avisos = await exigirCondonacionPermitida({
      descuento: sinTotal,
      vista: vista(false),
      usuarioId: 'otra',
      separacion: async () => 'bloquear',
      tratamiento: async () => 'solo_avisar',
      condonadoCentavos: 0,
    });

    expect(avisos).toEqual([]);
  });
});

describe('cuándo anular condona (se decide por el estado)', () => {
  const caso = (cambios: Partial<DescuentoDto>) =>
    anularCondona({ clase: 'anticipo', estado: 'vigente', movimientoId: null, ...cambios });

  it('un anticipo vigente sin Bancos condona, tenga o no forma de pago; también una deuda con el patrono', () => {
    expect(caso({})).toBe(true);
    expect(caso({ formaDePago: null } as Partial<DescuentoDto>)).toBe(true);
    expect(caso({ clase: 'deuda_con_el_patrono' })).toBe(true);
  });

  it('un anticipo por pagar o pagado por Bancos no: ahí el control es del flujo o de Bancos', () => {
    expect(caso({ estado: 'por_pagar' })).toBe(false);
    expect(caso({ movimientoId: 'mov' })).toBe(false);
    expect(caso({ clase: 'prestamo_de_tercero' })).toBe(false);
  });
});

describe('condonar por una edición que baja el monto', () => {
  const base = {
    descuento: dto({ saldo: null }),
    usuarioId: 'otra',
    separacion: async () => 'bloquear' as const,
    tratamiento: async () => 'solo_avisar' as const,
  };

  it('se exige sobre lo que baja, aunque el saldo sea otro', async () => {
    const sinPermiso = { ...base, vista: vista(false), condonadoCentavos: 5_000 };
    const conPermiso = { ...base, vista: vista(true), condonadoCentavos: 5_000 };

    await expect(exigirCondonacionPermitida(sinPermiso)).rejects.toThrow(CondonarSinPermiso);
    const avisos = await exigirCondonacionPermitida(conPermiso);
    expect(avisos.map((a) => a.codigo)).toEqual(['condonacion_puede_ser_salario']);
  });

  it('si no baja nada no se pide nada', async () => {
    await expect(exigirCondonacionPermitida({ ...base, vista: vista(false), condonadoCentavos: 0 })).resolves.toEqual(
      [],
    );
  });
});

describe('el aviso según el tratamiento aplicado (§37.18, decisión 5)', () => {
  const pedido = {
    descuento: dto(),
    vista: vista(true),
    usuarioId: 'otra',
    separacion: async () => 'bloquear' as const,
  };

  it('con ingreso afecto pide no agregarlo a mano; con solo avisar, consultar al contador', async () => {
    const automatico = await exigirCondonacionPermitida({
      ...pedido,
      tratamiento: async () => 'ingreso_afecto_en_planilla',
    });
    const manual = await exigirCondonacionPermitida({ ...pedido, tratamiento: async () => 'solo_avisar' });

    expect(automatico[0]?.detalle).toContain('No lo agregue a mano');
    expect(manual[0]?.detalle).toContain('Consulte a su contador');
  });
});
