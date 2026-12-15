import { describe, expect, it } from 'vitest';
import { QuienRegistroOPagoNoCondona } from '../../../dominio/errores-de-descuento.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { exigirCondonacionPermitida, saldoCondonado } from './condonacion.js';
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

  it('otra persona con el permiso condona sin aviso', async () => {
    await expect(exigir(base)).resolves.toEqual([]);
  });

  it.each(['registra', 'paga'])('con bloquear no condona quien %s el anticipo', async (usuario) => {
    await expect(exigir({ ...base, usuario })).rejects.toThrow(QuienRegistroOPagoNoCondona);
  });

  it.each(['registra', 'paga'])('con avisar condona quien %s el anticipo, con aviso', async (usuario) => {
    const avisos = await exigir({ ...base, usuario, separacion: 'avisar' });

    expect(avisos.map((a) => a.codigo)).toEqual(['condona_quien_registro']);
  });
});
