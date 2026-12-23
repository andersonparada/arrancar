import { beforeEach, describe, expect, it } from 'vitest';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { ConfiguracionDeRentaFija, CosechadoFijo } from '../../../pruebas/dobles-de-renta.soporte.js';
import type { AuxiliarEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import {
  ARTICULO,
  CONTRATO,
  LOCALIDAD,
  RUBRO,
  TODO,
  armarEscenario,
  contratoEnEspecie,
  operador,
  solicitudDeRenta,
  type ContratosFijos,
} from '../../../pruebas/escenario-de-renta.soporte.js';
import type { SolicitudDeRentaEnEspecie } from '../../dto/asignacion.dto.js';
import { RegistrarRentaEnEspecie } from './registrar-renta-en-especie.js';
import type { DependenciasDeRentaEnEspecie } from './preparar-renta-en-especie.js';
import {
  ArticuloDeRentaDistinto,
  PorcentajeYaDevengadoEnElCiclo,
  RentaExcedeLoPactado,
  RentaFueraDeLaVidaDelCiclo,
  RentaRequiereCiclo,
} from '../../../dominio/errores-de-renta-en-especie.js';
import { ReferenciasDeAsignacionesEnMemoria } from '../../../pruebas/dobles-de-asignaciones.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';

let ciclo: Ciclo;
let auxiliar: AuxiliarEnMemoria;
let contratos: ContratosFijos;
let dependencias: DependenciasDeRentaEnEspecie;

beforeEach(() => ({ ciclo, auxiliar, contratos, dependencias } = armarEscenario()));

const registrar = (cambios: Partial<SolicitudDeRentaEnEspecie> = {}, vista = TODO) =>
  new RegistrarRentaEnEspecie(dependencias).ejecutar(operador, {
    solicitud: solicitudDeRenta(ciclo.id.valor, cambios),
    vista,
  });

describe('la política de la renta en especie (respuesta del 2026-12-14)', () => {
  const politica = () => dependencias.configuracion as ConfiguracionDeRentaFija;

  it('la fecha contable es el último día del mes sin pasar de hoy, o el primero si la empresa lo pide', async () => {
    await expect(registrar({ mes: '2026-05-10' })).resolves.toMatchObject({ mes: '2026-05-01', fecha: '2026-05-31' });
    await expect(registrar({ mes: '2026-06-01' })).resolves.toMatchObject({ mes: '2026-06-01', fecha: '2026-06-01' });
    politica().politicaActual = { ...politica().politicaActual, fechaContable: 'primer_dia' };
    const otro = (dependencias.contratos as ContratosFijos).contrato as ContratoDeRenta;
    contratos.contrato = { ...otro, contratoId: CONTRATO };
    await expect(registrar({ mes: '2026-04-20', cicloId: null, localidadId: LOCALIDAD })).resolves.toMatchObject({
      fecha: '2026-04-01',
    });
  });

  it('un mes fuera de la vida del ciclo se bloquea, o solo se avisa si la empresa lo pide', async () => {
    await expect(registrar({ mes: '2026-04-10' })).rejects.toBeInstanceOf(RentaFueraDeLaVidaDelCiclo);
    politica().politicaActual = { ...politica().politicaActual, fueraDeLaVidaDelCiclo: 'avisar' };

    const renta = await registrar({ mes: '2026-04-10' });

    expect(renta.avisos).toEqual([expect.objectContaining({ codigo: 'renta_fuera_de_la_vida_del_ciclo' })]);
  });

  it('un primer costo anterior a la siembra adelanta el inicio de la vida del ciclo', async () => {
    auxiliar.primerCosto = '2026-04-02';

    await expect(registrar({ mes: '2026-04-10' })).resolves.toMatchObject({ mes: '2026-04-01' });
  });

  it('el porcentaje solo va a un ciclo y una vez por ciclo, salvo que se estime por mes', async () => {
    contratos.contrato = { ...contratoEnEspecie(), formaDeRenta: 'especie_porcentaje', porcentajeDeCosecha: '20.00' };

    await expect(registrar({ cicloId: null, localidadId: LOCALIDAD })).rejects.toBeInstanceOf(RentaRequiereCiclo);
    await registrar({ cantidad: '5' });
    await expect(registrar({ mes: '2026-06-01', cantidad: '5' })).rejects.toBeInstanceOf(
      PorcentajeYaDevengadoEnElCiclo,
    );
    politica().politicaActual = { ...politica().politicaActual, porcentaje: 'estimado_mensual_con_ajuste' };
    await expect(registrar({ mes: '2026-06-01', cantidad: '5' })).resolves.toMatchObject({ mes: '2026-06-01' });
  });

  it('con cosecha en el ciclo, el porcentaje no pasa del % de lo cosechado en las parcelas del contrato', async () => {
    contratos.contrato = { ...contratoEnEspecie(), formaDeRenta: 'especie_porcentaje', porcentajeDeCosecha: '20.00' };
    (dependencias.cosechado as CosechadoFijo).cosechado = '100.0000';

    await expect(registrar({ cantidad: '20.0001' })).rejects.toMatchObject({ codigo: 'renta_excede_la_cosecha' });
    await expect(registrar({ cantidad: '20' })).resolves.toMatchObject({ cantidad: '20' });
  });

  it('varios cortes: cada corte devenga su parte y el total no pasa del % de lo cosechado', async () => {
    contratos.contrato = { ...contratoEnEspecie(), formaDeRenta: 'especie_porcentaje', porcentajeDeCosecha: '20.00' };
    const cosechado = dependencias.cosechado as CosechadoFijo;
    cosechado.cosechado = '10.0000';
    await expect(registrar({ mes: '2026-05-01', cantidad: '2' })).resolves.toMatchObject({ cantidad: '2' });
    cosechado.cosechado = '30.0000';

    await expect(registrar({ mes: '2026-06-01', cantidad: '4.0001' })).rejects.toMatchObject({
      codigo: 'renta_excede_la_cosecha',
    });
    await expect(registrar({ mes: '2026-06-01', cantidad: '4' })).resolves.toMatchObject({ cantidad: '4' });
  });

  it('estimada por mes con ajuste: una cosecha parcial no frena la renta mensual (el tope va en el cierre)', async () => {
    contratos.contrato = { ...contratoEnEspecie(), formaDeRenta: 'especie_porcentaje', porcentajeDeCosecha: '20.00' };
    politica().politicaActual = { ...politica().politicaActual, porcentaje: 'estimado_mensual_con_ajuste' };
    await registrar({ mes: '2026-05-01', cantidad: '5' });
    (dependencias.cosechado as CosechadoFijo).cosechado = '10.0000';

    await expect(registrar({ mes: '2026-06-01', cantidad: '5' })).resolves.toMatchObject({ cantidad: '5' });
  });

  it('la renta por cosecha exige ciclo y no pasa de lo pactado en la temporada', async () => {
    contratos.contrato = { ...contratoEnEspecie(), periodicidad: 'por_cosecha', cantidadPorPeriodo: '10' };

    await expect(registrar({ cicloId: null, localidadId: LOCALIDAD })).rejects.toBeInstanceOf(RentaRequiereCiclo);
    await registrar({ mes: '2026-05-01', cantidad: '6' });
    await expect(registrar({ mes: '2026-06-01', cantidad: '5' })).rejects.toBeInstanceOf(RentaExcedeLoPactado);
    await expect(registrar({ mes: '2026-06-01', cantidad: '4' })).resolves.toMatchObject({ cantidad: '4' });
  });

  it('un artículo distinto al de las rentas vigentes se confirma; la empresa puede bloquearlo', async () => {
    const otroArticulo = crypto.randomUUID();
    dependencias.referencias = new ReferenciasDeAsignacionesEnMemoria([RUBRO], [LOCALIDAD], [ARTICULO, otroArticulo]);
    await registrar({ mes: '2026-05-01' });

    politica().politicaActual = { ...politica().politicaActual, articuloDistinto: 'bloquear' };
    await expect(
      registrar({ mes: '2026-06-01', articuloId: otroArticulo, confirmarArticuloDistinto: true }),
    ).rejects.toBeInstanceOf(ArticuloDeRentaDistinto);
    politica().politicaActual = { ...politica().politicaActual, articuloDistinto: 'avisar' };

    await expect(registrar({ mes: '2026-06-01', articuloId: otroArticulo })).rejects.toMatchObject({
      codigo: 'articulo_de_renta_por_confirmar',
    });
    const confirmada = await registrar({
      mes: '2026-06-01',
      articuloId: otroArticulo,
      confirmarArticuloDistinto: true,
    });
    expect(confirmada.avisos).toEqual([expect.objectContaining({ codigo: 'articulo_de_renta_distinto' })]);
  });

  it('una unidad del artículo distinta a la del contrato solo avisa', async () => {
    contratos.contrato = { ...contratoEnEspecie(), unidadDeEspecie: 'arroba' };

    const renta = await registrar();

    expect(renta.avisos).toEqual([expect.objectContaining({ codigo: 'unidad_de_renta_distinta' })]);
  });

  it('la unidad distinta se avisa en la primera renta con ese artículo, no cada mes', async () => {
    contratos.contrato = { ...contratoEnEspecie(), unidadDeEspecie: 'arroba' };
    await registrar({ mes: '2026-05-01' });

    const siguiente = await registrar({ mes: '2026-06-01' });

    expect(siguiente.avisos.map(({ codigo }) => codigo)).not.toContain('unidad_de_renta_distinta');
  });

  it('un contrato con prórroga automática sigue devengando después de su fecha de fin', async () => {
    contratos.contrato = { ...contratoEnEspecie(), fechaDeFin: '2026-02-28', prorrogaAutomatica: true };

    await expect(registrar({ mes: '2026-05-01' })).resolves.toMatchObject({ mes: '2026-05-01' });
  });
});
