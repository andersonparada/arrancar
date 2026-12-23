import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { Asignacion } from '../../servicios/asignaciones.api';
import type { ContratoParaRenta } from '../../servicios/contratos-en-especie.api';
import {
  articuloEsDistinto,
  conArticuloPorConfirmar,
  datosDeRenta,
  motivoDeConfirmar,
  faltaParaDevengar,
  montoEstimado,
  numeroDeContrato,
  previoDeRenta,
  rentaNueva,
  resumenAntesDeDevengar,
  sinElArticuloDelContrato,
  SIN_PREVIO,
  unidadDeLaRenta,
  type EdicionDeRenta,
} from './edicion-de-renta';

const contrato: ContratoParaRenta = {
  id: 'c1',
  numero: 3,
  anioDeNumero: 2026,
  localidadId: 'l1',
  localidadNombre: 'Finca',
  contraparte: 'Dueño',
  clase: 'arrendamiento',
  estado: 'vigente',
  fechaDeInicio: '2026-01-01',
  fechaDeFin: null,
  prorrogaAutomatica: false,
  fechaDeTerminacion: null,
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'mensual',
  cantidadPorPeriodo: '10',
  unidadDeEspecie: 'quintal',
  porcentajeDeCosecha: null,
  producto: 'Maíz',
  articuloId: null,
  parcelas: [],
};

const completa = (cambios: Partial<EdicionDeRenta> = {}): EdicionDeRenta => ({
  ...rentaNueva(contrato, '2026-03-01', SIN_PREVIO),
  cicloId: 'ciclo1',
  rubroId: 'rubro1',
  articuloId: 'art1',
  valorUnitario: '250',
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('monto estimado', () => {
  it('multiplica con enteros y redondea la mitad hacia arriba', () => {
    expect(montoEstimado('10', '250')).toBe('2500.00');
    expect(montoEstimado('0.5', '0.01')).toBe('0.01');
    expect(montoEstimado('1.2345', '1.234567')).toBe('1.52');
    expect(montoEstimado('0.0001', '1')).toBe('0.00');
  });

  it('no es válido con texto, signos o demasiados decimales', () => {
    expect(montoEstimado('', '1')).toBeNull();
    expect(montoEstimado('-1', '1')).toBeNull();
    expect(montoEstimado('1.12345', '1')).toBeNull();
    expect(montoEstimado('1', '1.1234567')).toBeNull();
  });
});

describe('renta nueva', () => {
  it('trae la cantidad pactada si la renta es en cantidad', () => {
    expect(rentaNueva(contrato, '2026-03-01', SIN_PREVIO).cantidad).toBe('10');
  });

  it('en un contrato anual propone la parte del mes y no toda la cantidad del año', () => {
    const anual = { ...contrato, periodicidad: 'anual', fechaDeInicio: '2026-01-01', cantidadPorPeriodo: '120' };
    expect(rentaNueva(anual, '2026-01-01', SIN_PREVIO).cantidad).toBe('10');
  });

  it('deja la cantidad vacía si la renta es un porcentaje de la cosecha', () => {
    const porcentaje = { ...contrato, formaDeRenta: 'especie_porcentaje' as const };
    expect(rentaNueva(porcentaje, '2026-03-01', SIN_PREVIO).cantidad).toBe('');
  });
});

describe('lo que depende de la cosecha', () => {
  const porCosecha = { ...contrato, periodicidad: 'por_cosecha', cantidadPorPeriodo: '40' };
  const porcentaje = { ...contrato, formaDeRenta: 'especie_porcentaje' as const, porcentajeDeCosecha: '20' };

  it('va siempre a un ciclo: no ofrece la bolsa y pide el ciclo', () => {
    const edicion = completa({ ...rentaNueva(porcentaje, '2026-03-01', { ...SIN_PREVIO, destino: 'bolsa' }) });

    expect(edicion.destino).toBe('ciclo');
    expect(faltaParaDevengar({ ...edicion, rubroId: 'r', articuloId: 'a', cantidad: '3', valorUnitario: '1' })).toMatch(
      /ciclo/,
    );
    expect(datosDeRenta({ ...completa({ destino: 'bolsa' }), contrato: porCosecha })).toMatchObject({
      cicloId: 'ciclo1',
      localidadId: null,
    });
  });

  it('«por cosecha» no trae la cantidad del mes: se escribe la de la cosecha', () => {
    expect(rentaNueva(porCosecha, '2026-03-01', SIN_PREVIO).cantidad).toBe('');
  });
});

describe('el producto distinto', () => {
  it('hay que confirmarlo y lo confirmado viaja al servidor', () => {
    const cambiado = completa({
      articuloAnterior: 'maiz',
      articuloId: 'frijol',
    });

    expect(faltaParaDevengar(cambiado)).toMatch(/Confirme que ahora se paga con otro producto/);
    const confirmado = { ...cambiado, confirmarArticuloDistinto: true };
    expect(faltaParaDevengar(confirmado)).toBeNull();
    expect(datosDeRenta(confirmado).confirmarArticuloDistinto).toBe(true);
  });

  it('el mismo artículo no pide nada ni manda la confirmación', () => {
    const igual = completa({ articuloAnterior: 'maiz', articuloId: 'maiz' });

    expect(faltaParaDevengar(igual)).toBeNull();
    expect(datosDeRenta(igual).confirmarArticuloDistinto).toBe(false);
  });
});

describe('el producto del contrato', () => {
  const pactado = { ...contrato, articuloId: 'maiz' };
  const previo = { ...SIN_PREVIO, articuloId: 'silo', valorUnitario: '80' };

  it('se propone antes que el de la última renta, sin arrastrar el precio de otro producto', () => {
    expect(rentaNueva(pactado, '2026-03-01', previo)).toMatchObject({ articuloId: 'maiz', valorUnitario: '' });
    expect(rentaNueva(contrato, '2026-03-01', previo)).toMatchObject({ articuloId: 'silo', valorUnitario: '80' });
  });

  it('pide confirmar si se elige otro, y no vuelve a preguntar por el de la última renta', () => {
    const nueva = { ...rentaNueva(pactado, '2026-03-01', previo), cantidad: '10', valorUnitario: '1' };
    const lleno = { ...nueva, cicloId: 'c', rubroId: 'r' };

    expect(faltaParaDevengar({ ...lleno, articuloId: 'frijol' })).toMatch(/Confirme/);
    expect(faltaParaDevengar({ ...lleno, articuloId: 'silo' })).toBeNull();
    expect(faltaParaDevengar(lleno)).toBeNull();
  });

  it('inactivo, se propone el de la última renta', () => {
    const nueva = rentaNueva(pactado, '2026-03-01', previo);

    expect(sinElArticuloDelContrato(nueva, previo)).toMatchObject({ articuloId: 'silo', valorUnitario: '80' });
  });
});

describe('la unidad de la renta', () => {
  it('en cantidad es la del contrato; en porcentaje, la unidad en que se cuenta el producto', () => {
    const porcentaje = { ...contrato, formaDeRenta: 'especie_porcentaje' as const };

    expect(unidadDeLaRenta(completa(), 'Libra')).toBe('quintal');
    expect(unidadDeLaRenta(completa({ contrato: porcentaje }), 'Libra')).toBe('Libra');
    expect(unidadDeLaRenta(completa({ contrato: porcentaje }), null)).toBe('unidades');
  });

  it('el número del contrato se escribe como en Parcelas', () => {
    expect(numeroDeContrato(contrato)).toBe('3-2026');
  });
});

describe('lo que falta', () => {
  it('pide primero lo que se elige y luego las cifras', () => {
    expect(faltaParaDevengar(completa({ cicloId: null }))).toMatch(/ciclo/);
    expect(faltaParaDevengar(completa({ rubroId: null }))).toMatch(/rubro/);
    expect(faltaParaDevengar(completa({ articuloId: null }))).toMatch(/producto/);
    expect(faltaParaDevengar(completa({ cantidad: '0' }))).toMatch(/cantidad/);
    expect(faltaParaDevengar(completa({ valorUnitario: '' }))).toMatch(/se vendería hoy/);
  });

  it('a la bolsa común no pide ciclo', () => {
    expect(faltaParaDevengar(completa({ destino: 'bolsa', cicloId: null }))).toBeNull();
  });

  it('avisa si el costo sale en cero', () => {
    expect(faltaParaDevengar(completa({ cantidad: '0.0001', valorUnitario: '1' }))).toMatch(/cero/);
  });

  it('con todo completo no falta nada', () => {
    expect(faltaParaDevengar(completa())).toBeNull();
  });
});

describe('datos para el servidor', () => {
  it('manda el ciclo o la localidad del contrato, nunca los dos', () => {
    expect(datosDeRenta(completa())).toMatchObject({ cicloId: 'ciclo1', localidadId: null, mes: '2026-03-01' });
    expect(datosDeRenta(completa({ destino: 'bolsa' }))).toMatchObject({ cicloId: null, localidadId: 'l1' });
  });
});

describe('resumen', () => {
  it('dice cuánto, a dónde y que no mueve la bodega', () => {
    const resumen = resumenAntesDeDevengar(completa(), {
      ciclo: 'MAIZ-1',
      rubro: 'Arrendamiento',
      articulo: 'Maíz',
      unidad: 'quintal',
    });
    expect(resumen).toMatch(/2,500\.00/);
    expect(resumen).toContain('ciclo MAIZ-1');
    expect(resumen).toContain('Marzo de 2026');
    expect(resumen).toContain('no sale nada de la bodega');
  });

  it('no dice nada si las cifras no valen', () => {
    expect(resumenAntesDeDevengar(completa({ cantidad: '' }), { ciclo: '', rubro: '', articulo: '', unidad: '' })).toBe(
      '',
    );
  });
});

describe('previo', () => {
  const renta = (cambios: Partial<Asignacion>): Asignacion =>
    ({
      origen: 'renta_en_especie',
      contratoId: 'c1',
      estado: 'vigente',
      mes: '2026-01-01',
      cicloId: 'ciclo1',
      rubroId: 'r1',
      articuloId: 'a1',
      valorUnitario: '240.000000',
      ...cambios,
    }) as Asignacion;

  it('recuerda lo de la renta vigente más reciente del contrato', () => {
    const previo = previoDeRenta('c1', [
      renta({ mes: '2026-01-01' }),
      renta({ mes: '2026-02-01', valorUnitario: '260.000000', cicloId: null }),
      renta({ mes: '2026-03-01', estado: 'anulada' }),
      renta({ mes: '2026-04-01', contratoId: 'otro' }),
    ]);
    expect(previo).toMatchObject({ destino: 'bolsa', valorUnitario: '260.000000', articuloId: 'a1' });
  });

  it('sin rentas no recuerda nada', () => {
    expect(previoDeRenta('c1', [])).toEqual(SIN_PREVIO);
  });
});

describe('el producto que el servidor pide confirmar', () => {
  const rechazo = (codigo: string) => new ErrorApi(422, { codigo, mensaje: 'Confirme el producto.' });
  // La pantalla cree que ya se entregó, pero el último fue el de un cierre, que no ve.
  const yaEntregado = completa({ articuloDelContrato: 'maiz', articuloAnterior: 'silo', articuloId: 'silo' });

  it('ofrece la confirmación y la manda', () => {
    const edicion = conArticuloPorConfirmar(yaEntregado, rechazo('articulo_de_renta_por_confirmar'));

    expect(articuloEsDistinto(edicion)).toBe(true);
    expect(faltaParaDevengar(edicion)).toMatch(/Confirme/);
    expect(motivoDeConfirmar(edicion)).toMatch(/contrato/);
    expect(datosDeRenta({ ...edicion, confirmarArticuloDistinto: true }).confirmarArticuloDistinto).toBe(true);
  });

  it('sin producto en el contrato dice que no es el de la última renta', () => {
    const sinPactado = completa({ articuloDelContrato: null, articuloAnterior: 'maiz', articuloId: 'maiz' });

    const edicion = conArticuloPorConfirmar(sinPactado, rechazo('articulo_de_renta_por_confirmar'));

    expect(articuloEsDistinto(edicion)).toBe(true);
    expect(motivoDeConfirmar(edicion)).toMatch(/última renta/);
  });

  it('otro rechazo no pide confirmar nada', () => {
    expect(conArticuloPorConfirmar(yaEntregado, rechazo('articulo_de_renta_distinto'))).toBe(yaEntregado);
  });
});
