import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Activo } from './activo.js';
import { Costo } from './costo.js';
import { ActivoDeOtroModulo } from './errores-de-activo.js';
import { CostoInvalido } from './errores-de-costo.js';
import { columnasDeOrigen, esDeOtroModulo, exigirSinOrigenAjeno } from './origen-de-activo.js';

const empresa = Identificador.nuevo<'Empresa'>();

const alta = (deOrigen?: { modulo: string; origenId: string }) =>
  Activo.crear(
    empresa,
    {
      datos: {
        ...{ codigo: 'AF-0001', descripcion: 'Plantación de café', claseId: crypto.randomUUID(), activoPadreId: null },
        ...{ tipoDeRegistro: 'activo', origen: 'construccion', propietario: null, formaDeTenencia: null },
        ...{ fechaDeAdquisicion: '2026-09-10', valorComoGanadoComun: null, valorDeMatricula: null },
        ...{ valorCatastral: null, valoresDelInmuebleCompleto: false, marca: null, modelo: null },
        ...{ numeroDeSerie: null, placa: null, cantidad: 1, observaciones: null },
      },
      ubicacion: { localidadId: null, departamentoId: null, responsable: null, enBodega: false },
      deOrigen,
    },
    'plantaciones',
  );

describe('origen de un activo', () => {
  it('un activo creado en Activos fijos no tiene origen y admite todo', () => {
    const activo = alta();

    expect(activo.instantanea()).toMatchObject({ moduloDeOrigen: null, origenId: null });
    expect(esDeOtroModulo(activo)).toBe(false);
    expect(() => exigirSinOrigenAjeno(activo)).not.toThrow();
  });

  it('el que trae origen guarda el módulo y el registro, y Activos fijos no lo toca (activo_de_otro_modulo)', () => {
    const origenId = crypto.randomUUID();
    const activo = alta({ modulo: 'cultivos', origenId });

    expect(activo.instantanea()).toMatchObject({ moduloDeOrigen: 'cultivos', origenId });
    expect(esDeOtroModulo(activo)).toBe(true);
    expect(() => exigirSinOrigenAjeno(activo)).toThrow(ActivoDeOtroModulo);
    expect(() => exigirSinOrigenAjeno(activo)).toThrow(/otro módulo/);
  });

  it('las columnas de origen van juntas o las dos nulas', () => {
    expect(columnasDeOrigen(null)).toEqual({ moduloDeOrigen: null, origenId: null });
    expect(columnasDeOrigen({ modulo: 'cultivos', origenId: 'x' })).toEqual({
      moduloDeOrigen: 'cultivos',
      origenId: 'x',
    });
  });
});

describe('costo que trae otro módulo', () => {
  const entrada = (montoCentavos: number) => ({
    ...{ empresaId: empresa, activoId: crypto.randomUUID(), fecha: '2026-09-10', montoCentavos },
    descripcion: 'Entregado por cultivos',
  });

  it('nace vigente, de origen «de_otro_modulo», en el libro fiscal y como construcción', () => {
    const costo = Costo.deOtroModulo(entrada(15_000_000)).instantanea();

    expect(costo).toMatchObject({
      origen: 'de_otro_modulo',
      claseDeCosto: 'construccion',
      estado: 'vigente',
      aplicaAlLibroFiscal: true,
      montoCentavos: 15_000_000,
    });
  });

  it('el monto es entero en centavos y mayor que cero', () => {
    for (const monto of [0, -1, 10.5]) expect(() => Costo.deOtroModulo(entrada(monto))).toThrow(CostoInvalido);
  });
});
