import { beforeEach, describe, expect, it } from 'vitest';
import { MontoDelCierreSinPermiso, PrecioDeReferenciaSinPermiso } from '../../../dominio/errores-de-cierres.js';
import {
  FRIJOL,
  MAIZ,
  armarCierres,
  conCosecha,
  contratoEnPorcentaje,
  operadorDeCierres as operador,
  renglonDeCosecha,
} from '../../../pruebas/armar-cierres.soporte.js';
import type { SolicitudDeCierre } from '../../dto/cierre.dto.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ProponerCierre } from './proponer-cierre.js';

let a: ReturnType<typeof armarCierres>;

const SIN_COSTOS = { verCostos: false };
const cerrar = (solicitud: SolicitudDeCierre = {}) =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: SIN_COSTOS });
const proponer = (solicitud: SolicitudDeCierre = {}) =>
  new ProponerCierre(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: SIN_COSTOS });

/** Un ciclo con maíz y frijol (sin precio copiado) y un contrato en porcentaje sin devengos que falta devengar. */
beforeEach(() => {
  a = armarCierres();
  const frijol = renglonDeCosecha('b', {
    ...{ articuloId: FRIJOL, articuloNombre: 'Frijol', papel: 'coproducto' },
    ...{ valorDeReferenciaCentavos: null, costoProvisionalCentavos: 5_000 },
  });
  a.costos.renglonesFijos = [renglonDeCosecha('a', { costoProvisionalCentavos: 15_000 }), frijol];
  a.costos.totalesFijos = {
    ...{ costoRealCentavos: 40_000, costoProvisionalCentavos: 20_000, perdidasCentavos: 0 },
    ...{ saldoCentavos: 20_000, trasladoAActivoCentavos: 0 },
  };
  a.contratos.contratos = [contratoEnPorcentaje()];
  a.cosechado.cosechado = '50.0000';
  a.rentas.arrendamiento = 'rubro-arrendamiento';
  a.rentas.principal(MAIZ, '2.000000');
  a.politica.politicaActual = { ...a.politica.politicaActual, porcentaje: 'estimado_mensual_con_ajuste' };
  a.costos.catalogo = [{ articuloId: FRIJOL, precioDeReferencia: '2.000000' }];
});

describe('el dinero del cierre sin cultivos.costos.ver', () => {
  it('rechaza el precio en finca y el valor de la renta con monto_sin_permiso', async () => {
    const precio = { preciosEnFinca: [{ articuloId: FRIJOL, precio: '3.000000' }] };
    const valor = { ajustesDeRenta: [{ contratoId: 'c1', valorUnitario: '2.500000' }] };

    for (const solicitud of [precio, valor]) {
      await expect(cerrar(solicitud)).rejects.toBeInstanceOf(MontoDelCierreSinPermiso);
      await expect(proponer(solicitud)).rejects.toMatchObject({ codigo: 'monto_sin_permiso' });
    }
    expect(a.cierres.cierres).toEqual([]);
    expect(a.ciclo.instantanea().estado).toBe('en_curso');
  });

  it('puede bajar la cantidad de la renta con motivo: solo pide el permiso de cerrar', async () => {
    const { cierre } = await cerrar({
      ajustesDeRenta: [{ contratoId: 'c1', cantidad: '1.0000', motivo: 'Aceptó menos' }],
    });

    expect(cierre.ajustesDeRenta[0]).toMatchObject({ cantidad: '1.0000', valorUnitario: null, monto: null });
  });

  it('la propuesta y el cierre salen sin valores ni precios, y el aviso del catálogo no dice el precio', async () => {
    const propuesta = await proponer();
    const { cierre, avisos } = await cerrar();

    expect(propuesta.ajustesDeRenta[0]).toMatchObject({ cantidad: '5.0000', valorUnitario: null, monto: null });
    expect(propuesta.preciosDeReferencia.every((precio) => precio.precio === null)).toBe(true);
    expect(propuesta.preciosDeReferencia).toContainEqual(
      expect.objectContaining({ articuloId: FRIJOL, origen: 'catalogo', precio: null }),
    );
    expect(cierre.preciosDeReferencia).toEqual([{ articuloId: FRIJOL, origen: 'catalogo', precio: null }]);
    const delCatalogo = avisos.find((aviso) => aviso.codigo === 'precio_de_referencia_del_catalogo');
    expect(delCatalogo?.mensaje).not.toMatch(/Q \d/);
    expect(JSON.stringify([propuesta, cierre, avisos])).not.toMatch(/(^|[^0-9])(2|10)\.000000/);
    // Se registra el mismo precio que vería propuesto quien sí ve los costos: el de la cosecha.
    expect(a.cierres.cierres[0]?.ajustesDeRenta[0]?.valorUnitario).toBe('10.000000');
  });

  it('sin precio de referencia de donde sacar un precio dice que lo anote quien vea los costos', async () => {
    a.costos.catalogo = [];

    await expect(cerrar()).rejects.toBeInstanceOf(PrecioDeReferenciaSinPermiso);
    await expect(cerrar()).rejects.toThrow(
      'Falta el precio de referencia de Frijol; lo debe anotar quien tenga permiso de ver costos.',
    );
  });

  it('sin valor para devengar la renta dice lo mismo, con el contrato', async () => {
    a.rentas.principal(MAIZ, null);
    conCosecha(a);
    a.costos.renglonesFijos = a.costos.renglonesFijos.map((uno) => ({ ...uno, valorDeReferenciaCentavos: null }));

    await expect(cerrar()).rejects.toThrow(
      'Falta el precio de referencia de la renta del contrato 1; lo debe anotar quien tenga permiso de ver costos.',
    );
  });
});
