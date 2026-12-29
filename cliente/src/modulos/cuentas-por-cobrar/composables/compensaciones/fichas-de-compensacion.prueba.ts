import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CompensacionConDetalle } from '../../servicios/tipos-de-compensaciones';
import {
  anulacionNueva,
  avisoDeRespaldo,
  consultaDeCompensaciones,
  detallesDeLaFicha,
  erroresDeAnulacion,
  resumenDeAnular,
  solicitudDeAnulacion,
} from './fichas-de-compensacion';
import { hayEnLosDosLados } from './se-puede-compensar';

const compensacion: CompensacionConDetalle = {
  ...{ id: 'k', numero: '3/2027', fecha: '2027-02-20', registradaEl: '2027-02-20', registradaPor: 'Ana' },
  ...{ monto: '150.00', clienteId: 'c', proveedorId: 'p', nombre: 'Don Luis', referenciaDelAcuerdo: 'Acta 1' },
  ...{ tipoDeRespaldo: 'escritura_publica', numeroDeRespaldo: '25', fechaDeRespaldo: '2027-02-19' },
  ...{ motivoDeLaFecha: null, observaciones: null, estado: 'vigente', avisoDelUmbral: null, sumaDelMes: null },
  ...{ anulacion: null, porCobrar: [], porPagar: [], avisos: [], nit: null, tieneArchivo: false },
};

const valorDe = (etiqueta: string, de = compensacion) =>
  detallesDeLaFicha(de).find((detalle) => detalle.etiqueta === etiqueta)?.valor;

beforeEach(() => setActivePinia(createPinia()));

describe('ficha y anulación de una compensación', () => {
  it('dice el respaldo y quién la registró', () => {
    expect(valorDe('Respaldo')).toMatch(/^Escritura pública 25 del /);
    expect(valorDe('Registrada')).toContain('por Ana');
    expect(valorDe('Anulada')).toBeUndefined();
  });

  it('sin escritura pública deja la nota de respaldo a la vista', () => {
    expect(avisoDeRespaldo(compensacion)).toBeNull();
    expect(avisoDeRespaldo({ ...compensacion, tipoDeRespaldo: 'liquidacion_firmada' })).toContain('contador');
    expect(avisoDeRespaldo({ ...compensacion, avisoDelUmbral: 'avisar' })).toContain('Se registró con aviso');
  });

  it('muestra por qué se anuló', () => {
    const anulada = {
      ...compensacion,
      anulacion: { fecha: '2027-02-21', motivo: 'Mal', referencia: null, porErrorDeRegistro: true, por: null },
    };
    expect(valorDe('Motivo de anulación', anulada)).toBe('Mal');
    expect(valorDe('Por qué no hay acuerdo', anulada)).toContain('no se llegó a firmar');
  });

  it('pide motivo y el acuerdo de ambos, salvo error de registro', () => {
    expect(Object.keys(erroresDeAnulacion(anulacionNueva()))).toEqual(['motivo', 'referenciaDeAnulacion']);
    const error = { motivo: ' Mal ', porErrorDeRegistro: true, referencia: 'sobra' };
    expect(erroresDeAnulacion(error)).toEqual({});
    expect(solicitudDeAnulacion(error)).toEqual({ motivo: 'Mal', porErrorDeRegistro: true });
    expect(resumenDeAnular(compensacion)).toContain('vuelve a deber');
  });

  it('manda solo los filtros puestos', () => {
    expect(consultaDeCompensaciones({ clienteId: null, estado: '', desde: '', hasta: '' }, 2)).toEqual({
      pagina: 2,
      limite: 50,
    });
  });

  it('solo ofrece compensar con saldo en los dos lados', () => {
    const propuesta = { clienteId: 'c', proveedorId: 'p', nombre: 'L', total: '0.00' };
    const con = [{ saldo: '1.00' }] as never;
    expect(hayEnLosDosLados({ ...propuesta, porCobrar: con, porPagar: con })).toBe(true);
    expect(hayEnLosDosLados({ ...propuesta, porCobrar: con, porPagar: [] })).toBe(false);
  });
});
