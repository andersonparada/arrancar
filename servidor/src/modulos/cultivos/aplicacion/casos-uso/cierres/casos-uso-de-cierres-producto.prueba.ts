import { beforeEach, describe, expect, it } from 'vitest';
import { ArticuloDeRentaSinResolver } from '../../../dominio/errores-de-ajuste-de-renta.js';
import {
  MAIZ,
  TODO,
  armarCierres,
  conCosecha,
  contratoEnPorcentaje,
  operadorDeCierres as operador,
} from '../../../pruebas/armar-cierres.soporte.js';
import type { SolicitudDeCierre } from '../../dto/cierre.dto.js';
import { CerrarCiclo } from './cerrar-ciclo.js';

const SILO = '0191f0c8-1111-7000-8000-000000000051';
let a: ReturnType<typeof armarCierres>;

const cerrar = (solicitud: SolicitudDeCierre = {}) =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: TODO });

const producto = (articuloId: string, destinoId: string | null) => ({
  ...{ articuloId, destinoId, papel: 'principal', precioDeReferencia: '2.000000' },
});

beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
  const { cultivoId, destinoId } = a.ciclo.instantanea();
  // Un principal para otro destino primero: el del destino del ciclo es el maíz (sin destino).
  a.rentas.productos.set(cultivoId, [producto(SILO, `${destinoId}-otro`), producto(MAIZ, destinoId)]);
  a.rentas.articulos.set(SILO, { nombre: 'Silo', unidad: 'tonelada' });
  a.rentas.arrendamiento = 'rubro-arrendamiento';
  a.cosechado.porArticulo = new Map([[MAIZ, [{ fecha: '2026-09-15', parcelaId: null, cantidad: '50.0000' }]]]);
  a.politica.politicaActual = { ...a.politica.politicaActual, porcentaje: 'estimado_mensual_con_ajuste' };
});

describe('el producto de la renta al cerrar', () => {
  it('sale del principal del destino del ciclo, con los productos de su cultivo', async () => {
    a.contratos.contratos = [contratoEnPorcentaje()];

    const { cierre } = await cerrar();

    expect(cierre.ajustesDeRenta).toMatchObject([{ articuloId: MAIZ, cantidad: '5.0000' }]);
  });

  it('el artículo del contrato que no se cosechó pide confirmar; confirmado, se devenga lo cosechado', async () => {
    a.contratos.contratos = [{ ...contratoEnPorcentaje(), articuloId: SILO }];

    await expect(cerrar()).rejects.toBeInstanceOf(ArticuloDeRentaSinResolver);
    const { cierre } = await cerrar({ ajustesDeRenta: [{ contratoId: 'c1', confirmarArticuloDistinto: true }] });

    expect(cierre.ajustesDeRenta).toMatchObject([{ articuloId: MAIZ, cantidad: '5.0000' }]);
  });

  it('si ya fue el de la última renta del contrato, pasa sin volver a preguntar', async () => {
    a.contratos.contratos = [{ ...contratoEnPorcentaje(), articuloId: SILO }];
    a.rentas.ultimos.set('c1', MAIZ);

    const { avisos } = await cerrar();

    expect(avisos.map((aviso) => aviso.codigo)).toContain('articulo_de_renta_distinto');
  });

  it('un producto cosechado cuenta aunque ya no esté en el catálogo', async () => {
    const { cultivoId, destinoId } = a.ciclo.instantanea();
    a.rentas.productos.set(cultivoId, [producto(SILO, destinoId)]);
    a.contratos.contratos = [{ ...contratoEnPorcentaje(), articuloId: MAIZ }];

    const { cierre } = await cerrar({ ajustesDeRenta: [{ contratoId: 'c1', valorUnitario: '2' }] });

    expect(cierre.ajustesDeRenta).toMatchObject([{ articuloId: MAIZ, cantidad: '5.0000' }]);
  });
});
