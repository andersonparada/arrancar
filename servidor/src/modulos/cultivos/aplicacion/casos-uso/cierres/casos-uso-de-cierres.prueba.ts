import { beforeEach, describe, expect, it } from 'vitest';
import { CicloSinCosecha, CierreDeFormacion, PrecioParaRepartirFaltante } from '../../../dominio/errores-de-cierres.js';
import { cicloNuevo } from '../../../pruebas/escenario-de-cosechas.soporte.js';
import { CiclosEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import { CicloNoAbierto } from '../../../dominio/errores-de-ciclos.js';
import {
  FRIJOL,
  MAIZ,
  TODO,
  armarCierres,
  conCosecha,
  operadorDeCierres as operador,
  renglonDeCosecha,
} from '../../../pruebas/armar-cierres.soporte.js';
import type { SolicitudDeCierre } from '../../dto/cierre.dto.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ProponerCierre } from './proponer-cierre.js';

let a: ReturnType<typeof armarCierres>;

beforeEach(() => {
  a = armarCierres();
});

const cerrar = (solicitud: SolicitudDeCierre = {}) =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: TODO });
const proponer = (solicitud: SolicitudDeCierre = {}) =>
  new ProponerCierre(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud, vista: TODO });

const filas = () => a.auxiliar.filas.map((f) => [f.origen, f.montoCentavos, f.esReversa]);

describe('CerrarCiclo', () => {
  it('manda a Inventarios la diferencia, deja el saldo en cero con la fila de liquidación y audita', async () => {
    conCosecha(a);

    const { cierre } = await cerrar();

    expect(cierre).toMatchObject({ estado: 'vigente', diferencia: '100.00', ajustado: '100.00', deterioro: '0.00' });
    expect(a.inventario.pedidos[0]?.partes).toEqual([{ movimientoDeEntradaId: 'mov-a', montoCentavos: 10_000 }]);
    expect(filas()).toEqual([['liquidacion', -10_000, false]]);
    expect(a.ciclo.instantanea().estado).toBe('cerrado');
    expect(a.auditoria.acciones()).toEqual(['cultivos.ciclos:cerrar']);
  });

  it('con el costo provisional por encima del valor neto baja el costo (rebaja) y el exceso sale como deterioro del ciclo', async () => {
    a.costos.totalesFijos = { ...a.costos.totalesFijos, costoRealCentavos: 30_000, saldoCentavos: 10_000 };
    a.costos.totalesFijos.costoProvisionalCentavos = 20_000;
    a.costos.renglonesFijos = [
      renglonDeCosecha('a', { valorDeReferenciaCentavos: 500, costoProvisionalCentavos: 20_000 }),
    ];

    const { cierre, avisos } = await cerrar();

    expect(cierre).toMatchObject({ diferencia: '100.00', ajustado: '-195.00', deterioro: '295.00' });
    expect(a.inventario.pedidos[0]?.partes).toEqual([{ movimientoDeEntradaId: 'mov-a', montoCentavos: -19_500 }]);
    expect(filas()).toEqual([
      ['deterioro_del_ciclo', -29_500, false],
      ['liquidacion', 19_500, false],
    ]);
    expect(avisos.map((aviso) => aviso.codigo)).toContain('deterioro_posible');
  });

  describe('un ciclo sin cosechas', () => {
    it('con pérdidas se cierra y su saldo después de las pérdidas va a deterioro del ciclo', async () => {
      a.costos.totalesFijos = {
        ...{ costoRealCentavos: 50_000, costoProvisionalCentavos: 0, perdidasCentavos: 20_000 },
        ...{ saldoCentavos: 30_000, trasladoAActivoCentavos: 0 },
      };
      a.costos.perdidasFijas = { ultimaFecha: '2026-09-01', hayPerdidaTotal: false };

      const { cierre } = await cerrar();

      expect(cierre).toMatchObject({ deterioro: '300.00', ajustado: '0.00', documentosDeInventarioIds: [] });
      expect(filas()).toEqual([['deterioro_del_ciclo', -30_000, false]]);
    });

    it('sin cosechas ni pérdidas se rechaza', async () => {
      await expect(cerrar()).rejects.toBeInstanceOf(CicloSinCosecha);
    });
  });

  it('un ciclo ya cerrado no se cierra otra vez', async () => {
    conCosecha(a);
    await cerrar();

    await expect(cerrar()).rejects.toBeInstanceOf(CicloNoAbierto);
  });

  it('un ciclo de formación termina al iniciar la producción de su plantación, no con cerrar', async () => {
    const formacion = cicloNuevo({ clase: 'formacion' });
    a.dependencias.ciclos = new CiclosEnMemoria([formacion]);

    const intento = new CerrarCiclo(a.dependencias).ejecutar(operador, {
      cicloId: formacion.id.valor,
      solicitud: {},
      vista: TODO,
    });

    await expect(intento).rejects.toBeInstanceOf(CierreDeFormacion);
  });

  describe('el aviso de subproducto pendiente', () => {
    it('sale si el cultivo tiene subproductos y el ciclo no cosechó ninguno', async () => {
      conCosecha(a);
      a.costos.conSubproductos = true;

      const { avisos } = await cerrar();

      expect(avisos).toEqual([
        {
          codigo: 'subproducto_pendiente',
          mensaje: '¿Ya salió el rastrojo? Si lo va a vender, regístrelo antes de cerrar.',
        },
      ]);
    });

    it('no sale si ya cosechó el rastrojo, si el cultivo no tiene subproductos o si la empresa lo apagó', async () => {
      conCosecha(a);
      a.costos.conSubproductos = true;
      a.costos.renglonesFijos.push(renglonDeCosecha('s', { papel: 'subproducto', articuloId: 'rastrojo' }));
      expect((await proponer()).avisos).toEqual([]);

      a.costos.renglonesFijos.pop();
      a.costos.conSubproductos = false;
      expect((await proponer()).avisos).toEqual([]);

      a.costos.conSubproductos = true;
      a.configuracion.avisar = false;
      expect((await proponer()).avisos).toEqual([]);
    });
  });
});

describe('un solo artículo sin precio de referencia', () => {
  it('cierra y avisa que no se revisó el valor neto', async () => {
    conCosecha(a);
    a.costos.renglonesFijos = [
      renglonDeCosecha('a', { valorDeReferenciaCentavos: null, costoProvisionalCentavos: 20_000 }),
    ];

    const { avisos } = await cerrar();

    expect(avisos).toContainEqual({
      codigo: 'sin_precio_para_valor_neto',
      mensaje: 'Sin precio para revisar el valor neto',
    });
  });
});

describe('el reparto entre principal y coproducto', () => {
  beforeEach(() => {
    const maiz = renglonDeCosecha('a', { costoProvisionalCentavos: 15_000 });
    const frijol = renglonDeCosecha('b', {
      ...{ articuloId: FRIJOL, articuloNombre: 'Frijol', papel: 'coproducto' },
      ...{ valorDeReferenciaCentavos: null, costoProvisionalCentavos: 5_000 },
    });
    a.costos.renglonesFijos = [maiz, frijol];
    a.costos.totalesFijos = {
      ...{ costoRealCentavos: 40_000, costoProvisionalCentavos: 20_000, perdidasCentavos: 0 },
      ...{ saldoCentavos: 20_000, trasladoAActivoCentavos: 0 },
    };
  });

  it('con un artículo sin precio y varios artículos, sin precio en finca ni en catálogo se rechaza y dice cuál', async () => {
    await expect(cerrar()).rejects.toBeInstanceOf(PrecioParaRepartirFaltante);
    a.costos.unidades[FRIJOL] = 'Quintal';
    await expect(cerrar()).rejects.toThrow(
      'Anote el precio de referencia de Frijol (quetzales por Quintal) para repartir el costo.',
    );
    await expect(cerrar()).rejects.toMatchObject({
      detalles: { articuloId: FRIJOL, nombre: 'Frijol', unidad: 'Quintal' },
    });
    expect(a.ciclo.instantanea().estado).toBe('en_curso');
  });

  it('con el precio en finca anotado lo usa y lo guarda en el cierre', async () => {
    const { cierre, avisos } = await cerrar({ preciosEnFinca: [{ articuloId: FRIJOL, precio: '2.000000' }] });

    expect(cierre.preciosDeReferencia).toEqual([{ articuloId: FRIJOL, origen: 'anotado', precio: '2.000000' }]);
    expect(avisos).toEqual([]);
    expect(a.inventario.pedidos).toHaveLength(1);
  });

  it('la propuesta trae el precio de la cosecha y, aparte, el anotado, cada uno con su unidad; sin costos.ver, sin precios', async () => {
    a.costos.unidades = { [MAIZ]: 'Quintal', [FRIJOL]: 'Libra' };
    a.costos.catalogo = [{ articuloId: FRIJOL, precioDeReferencia: '3.000000' }];
    const solicitud = { preciosEnFinca: [{ articuloId: FRIJOL, precio: '2.000000' }] };
    const proponer = (verCostos: boolean) =>
      new ProponerCierre(a.dependencias).ejecutar(operador, {
        cicloId: a.ciclo.id.valor,
        solicitud: verCostos ? solicitud : {},
        vista: { verCostos },
      });

    const { preciosDeReferencia } = await proponer(true);
    const sinPrecios = (await proponer(false)).preciosDeReferencia;

    expect(preciosDeReferencia).toEqual([
      expect.objectContaining({ articuloId: MAIZ, unidad: 'Quintal', origen: 'cosecha', precio: '10.000000' }),
      expect.objectContaining({ articuloId: FRIJOL, unidad: 'Libra', origen: 'anotado', precio: '2.000000' }),
    ]);
    expect(preciosDeReferencia[0]?.cosecha).toMatchObject({
      cantidad: '100.0000',
      valor: '1000.00',
      cosechas: 1,
      rango: null,
    });
    expect(sinPrecios.map((precio) => precio.precio)).toEqual([null, null]);
    expect(sinPrecios[0]?.cosecha).toMatchObject({ valor: null, cosechas: 1 });
  });

  it('sin precio anotado usa el del catálogo y avisa', async () => {
    a.costos.catalogo = [{ articuloId: FRIJOL, precioDeReferencia: '2.000000' }];

    const { cierre, avisos } = await cerrar();

    expect(cierre.preciosDeReferencia).toEqual([{ articuloId: FRIJOL, origen: 'catalogo', precio: '2.000000' }]);
    expect(avisos.map((aviso) => aviso.codigo)).toEqual(['precio_de_referencia_del_catalogo']);
  });

  it('el rastrojo cosechado antes del cierre no se toca: no entra en el ajuste', async () => {
    a.costos.catalogo = [{ articuloId: FRIJOL, precioDeReferencia: '2.000000' }];
    a.costos.renglonesFijos.push(
      renglonDeCosecha('s', { papel: 'subproducto', articuloId: 'rastrojo', costoProvisionalCentavos: 1_000 }),
    );
    a.costos.totalesFijos.costoProvisionalCentavos = 21_000;
    a.costos.totalesFijos.saldoCentavos = 19_000;

    await cerrar();

    const movimientos = a.inventario.pedidos.flatMap((pedido) => pedido.partes.map((p) => p.movimientoDeEntradaId));
    expect(movimientos).not.toContain('mov-s');
  });
});

describe('ProponerCierre', () => {
  it('muestra el cierre sin escribir nada y sin montos para quien no ve costos', async () => {
    conCosecha(a);

    const sinCostos = await new ProponerCierre(a.dependencias).ejecutar(operador, {
      cicloId: a.ciclo.id.valor,
      solicitud: {},
      vista: { verCostos: false },
    });

    expect(sinCostos).toMatchObject({ fecha: '2026-10-20', diferencia: null, ajustado: null, deterioro: null });
    expect(a.cierres.cierres).toEqual([]);
    expect(a.auxiliar.filas).toEqual([]);
    expect(a.inventario.pedidos).toEqual([]);
    expect(a.ciclo.instantanea().estado).toBe('en_curso');
  });
});
