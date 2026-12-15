import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  CosechaAntesDeLaCarencia,
  CosechaDeCicloCerrado,
  CosechaInvalida,
  CosechaYaAnulada,
  FechaDeCosechaInvalida,
  PrecioDeReferenciaFaltante,
  ProductoDeOtroDestino,
  ProductoNoEsDelCultivo,
} from '../../../dominio/errores-de-cosechas.js';
import { CiclosCerradosEnMemoria } from '../../../pruebas/dobles-de-aplicaciones.js';
import { productoDePrueba } from '../../../pruebas/dobles-de-cosechas.js';
import { AnularCosecha } from './anular-cosecha.js';
import {
  DESTINO_SILO,
  FRIJOL,
  MAIZ,
  OTRO,
  SIN_COSTOS,
  TODO,
  armar,
  auditoria,
  auxiliar,
  cicloNuevo,
  ciclo,
  configuracion,
  dependencias,
  inventario,
  operador,
  producto,
  publicador,
  referencias,
  registrar,
  usarDependencias,
} from '../../../pruebas/escenario-de-cosechas.soporte.js';

beforeEach(() => armar());

describe('RegistrarCosecha', () => {
  it('costea con el presupuesto pendiente, mete el producto con el lote del ciclo y resta el costo del auxiliar', async () => {
    const cosecha = await registrar();

    expect(inventario.entradas[0]!.renglones).toEqual([
      { articuloId: MAIZ, cantidad: '20.0000', costoCentavos: 30_000, codigoDeLote: 'MZ-2026' },
    ]);
    expect(cosecha).toMatchObject({ costoTotal: '300.00', valuacion: 'costo', estado: 'vigente' });
    expect(cosecha.renglones[0]).toMatchObject({ costo: '300.00', costoUnitarioProvisional: '15.000000' });
    expect(auxiliar.filas).toEqual([
      expect.objectContaining({ origen: 'cosecha', montoCentavos: -30_000, esReversa: false, rubroId: null }),
    ]);
    expect(publicador.nombres()).toEqual(['cultivos.cosecha_registrada']);
    expect(ciclo.instantanea().estado).toBe('en_curso');
  });

  it('con el modo acumulado ignora el presupuesto', async () => {
    configuracion.parametros = { ...configuracion.parametros, costoProvisional: 'acumulado' };

    const cosecha = await registrar();

    expect(cosecha.costoTotal).toBe('1000.00');
  });

  it('descuenta la merma normal: entra menos, el costo no baja y se guarda lo medido', async () => {
    const cosecha = await registrar({ renglones: [producto(MAIZ, { cantidad: '25', mermaNormalPct: '20' })] });

    expect(inventario.entradas[0]!.renglones[0]).toMatchObject({ cantidad: '20.0000', costoCentavos: 30_000 });
    expect(cosecha.renglones[0]).toMatchObject({ cantidad: '20.0000', cantidadBruta: '25.0000', mermaNormalPct: '20' });
  });

  it('mide por volumen: toneladas por densidad pasadas a la unidad base', async () => {
    referencias.factorDeToneladas = 10;

    await registrar({
      renglones: [producto(MAIZ, { cantidad: null, metodoDeMedicion: 'volumen', volumenM3: '20', densidadTM3: '1' })],
    });

    expect(inventario.entradas[0]!.renglones[0]).toMatchObject({ cantidad: '200.0000' });
  });

  it('un coproducto sin precio entre varios productos no se puede repartir', async () => {
    armar([productoDePrueba({ articuloId: MAIZ }), productoDePrueba({ articuloId: FRIJOL, papel: 'coproducto' })]);

    await expect(registrar({ renglones: [producto(MAIZ), producto(FRIJOL, { cantidad: '5' })] })).rejects.toThrow(
      PrecioDeReferenciaFaltante,
    );
    expect(inventario.entradas).toEqual([]);
  });

  it('la milpa cosecha el frijol con el costo del maíz por su precio relativo, y solo el maíz cuenta en la producción', async () => {
    armar([
      productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '200' }),
      productoDePrueba({
        articuloId: FRIJOL,
        papel: 'coproducto',
        precioDeReferencia: '600',
        cuentaEnProduccion: false,
      }),
    ]);

    const cosecha = await registrar({
      renglones: [producto(MAIZ, { cantidad: '10' }), producto(FRIJOL, { cantidad: '2' })],
    });

    expect(cosecha.costoTotal).toBe('150.00');
    expect(cosecha.renglones.map((renglon) => renglon.costo)).toEqual(['93.75', '56.25']);
    expect(auxiliar.filas[0]!.montoCentavos).toBe(-15_000);
  });

  it('las calidades con precio distinto cuentan en la producción y se reparten por valor relativo', async () => {
    armar([
      productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '100' }),
      productoDePrueba({ articuloId: OTRO, papel: 'coproducto', precioDeReferencia: '50' }),
    ]);

    const cosecha = await registrar({
      renglones: [producto(MAIZ, { cantidad: '10' }), producto(OTRO, { cantidad: '10' })],
    });

    // Las calidades suman kilos con el principal: 1 500.00 entre 100 kg por 20 kg, a 2/3 y 1/3 por valor relativo.
    expect(cosecha.costoTotal).toBe('300.00');
    expect(cosecha.renglones.map((renglon) => renglon.costo)).toEqual(['200.00', '100.00']);
  });

  it('el subproducto entra a su valor neto y rebaja el costo, con aviso si es importante', async () => {
    armar([
      productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '100' }),
      productoDePrueba({
        articuloId: OTRO,
        papel: 'subproducto',
        precioDeReferencia: '10',
        costosDeVentaEstimados: '10',
        cuentaEnProduccion: false,
      }),
    ]);

    const cosecha = await registrar({
      renglones: [producto(MAIZ, { cantidad: '10' }), producto(OTRO, { cantidad: '100' })],
    });

    expect(cosecha.renglones.map((renglon) => renglon.costo)).toEqual(['0.00', '150.00']);
    expect(cosecha.avisos.map((aviso) => aviso.codigo)).toEqual(['subproducto_importante', 'subproducto_sin_saldo']);
  });

  it('una plantación en formación entra a valor de referencia menos costos de venta y no toca el auxiliar', async () => {
    armar(
      [productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '10', costosDeVentaEstimados: '20' })],
      cicloNuevo({ clase: 'formacion' }),
    );

    const cosecha = await registrar();

    expect(cosecha).toMatchObject({ valuacion: 'valor_de_referencia', costoTotal: '160.00' });
    expect(auxiliar.filas).toEqual([]);
    expect(publicador.nombres()).toEqual(['cultivos.cosecha_registrada']);
  });

  it('una formación sin precio de referencia no se puede cosechar', async () => {
    armar([productoDePrueba({ articuloId: MAIZ })], cicloNuevo({ clase: 'formacion' }));

    await expect(registrar()).rejects.toThrow(PrecioDeReferenciaFaltante);
  });

  it('cosechar antes de la carencia deja el aviso y la marca, o es error si la empresa lo pidió', async () => {
    referencias.carenciaHasta = '2026-09-25';

    const cosecha = await registrar();
    configuracion.parametros = { ...configuracion.parametros, bloquearPorCarencia: true };

    expect(cosecha.avisoDeCarencia).toBe(true);
    expect(cosecha.avisos.map((aviso) => aviso.codigo)).toEqual(['carencia']);
    await expect(registrar()).rejects.toThrow(CosechaAntesDeLaCarencia);
  });

  it('solo acepta productos del cultivo y del destino del ciclo', async () => {
    armar([
      productoDePrueba({ articuloId: MAIZ, destinoId: DESTINO_SILO }),
      productoDePrueba({ articuloId: FRIJOL, papel: 'coproducto', precioDeReferencia: '5' }),
    ]);

    await expect(registrar({ renglones: [producto(OTRO)] })).rejects.toThrow(ProductoNoEsDelCultivo);
    await expect(registrar({ renglones: [producto(MAIZ)] })).rejects.toThrow(ProductoDeOtroDestino);
    armar([productoDePrueba({ articuloId: MAIZ, destinoId: DESTINO_SILO })], cicloNuevo({ destinoId: DESTINO_SILO }));
    await expect(registrar()).resolves.toMatchObject({ estado: 'vigente' });
  });

  it('valida la fecha y la forma antes de tocar la bodega', async () => {
    await expect(registrar({ fecha: '2999-01-01' })).rejects.toThrow(FechaDeCosechaInvalida);
    await expect(registrar({ renglones: [] })).rejects.toThrow(CosechaInvalida);
    await expect(registrar({ renglones: [producto(MAIZ, { cantidad: null })] })).rejects.toThrow(CosechaInvalida);
    await expect(registrar({ renglones: [producto(MAIZ, { cantidad: '0' })] })).rejects.toThrow(CosechaInvalida);
    expect(inventario.entradas).toEqual([]);
  });

  it('un ciclo inexistente o cerrado no admite cosechas', async () => {
    await expect(registrar({ cicloId: crypto.randomUUID() })).rejects.toThrow(RecursoNoEncontrado);
    usarDependencias({ ...dependencias, ciclos: new CiclosCerradosEnMemoria(ciclo) });

    await expect(registrar()).rejects.toThrow(CosechaDeCicloCerrado);
  });

  it('sin costos.ver la cosecha sale sin dinero', async () => {
    const cosecha = await registrar({}, SIN_COSTOS);

    expect(cosecha.costoTotal).toBeNull();
    expect(cosecha.renglones[0]).toMatchObject({
      costo: null,
      costoUnitarioProvisional: null,
      precioDeReferencia: null,
    });
    expect(cosecha.renglones[0]!.cantidad).toBe('20.0000');
  });
});

describe('AnularCosecha', () => {
  const anular = (cosechaId: string, motivo = 'Se pesó mal', vista = TODO) =>
    new AnularCosecha(dependencias).ejecutar(operador, { cosechaId, motivo, vista });

  it('anula la entrada en Inventarios, agrega la fila contraria, anuncia y deja el rastro con el costo', async () => {
    const cosecha = await registrar();

    const anulada = await anular(cosecha.id, 'Se pesó mal', SIN_COSTOS);

    expect(anulada).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Se pesó mal', costoTotal: null });
    expect(inventario.anuladas).toEqual([cosecha.id]);
    expect(auxiliar.filas).toHaveLength(2);
    expect(auxiliar.filas[1]).toMatchObject({ origen: 'cosecha', montoCentavos: 30_000, esReversa: true });
    expect(publicador.nombres()).toEqual(['cultivos.cosecha_registrada', 'cultivos.cosecha_anulada']);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'cultivos.cosechas',
        accion: 'anular',
        anterior: expect.objectContaining({ costoTotal: '300.00' }),
      }),
    ]);
  });

  it('una cosecha de formación se anula sin fila en el auxiliar', async () => {
    armar([productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '10' })], cicloNuevo({ clase: 'formacion' }));
    const cosecha = await registrar();

    await anular(cosecha.id);

    expect(auxiliar.filas).toEqual([]);
  });

  it('si Inventarios no deja anular porque lo cosechado ya salió, no queda nada a medias', async () => {
    const cosecha = await registrar();
    inventario.falloAlAnular = new CosechaInvalida('Existencia negativa');

    await expect(anular(cosecha.id)).rejects.toThrow('Existencia negativa');
    expect(auxiliar.filas).toHaveLength(1);
    expect(auditoria.entradas).toEqual([]);
  });

  it('no anula dos veces, sin motivo, ni una cosecha ajena o de un ciclo cerrado', async () => {
    const cosecha = await registrar();
    await anular(cosecha.id);

    await expect(anular(cosecha.id)).rejects.toThrow(CosechaYaAnulada);
    await expect(anular(crypto.randomUUID())).rejects.toThrow(RecursoNoEncontrado);
    const otra = await registrar();
    await expect(anular(otra.id, '  ')).rejects.toThrow(CosechaInvalida);
    usarDependencias({ ...dependencias, ciclos: new CiclosCerradosEnMemoria(ciclo) });
    await expect(anular(otra.id)).rejects.toThrow(CosechaDeCicloCerrado);
  });
});
