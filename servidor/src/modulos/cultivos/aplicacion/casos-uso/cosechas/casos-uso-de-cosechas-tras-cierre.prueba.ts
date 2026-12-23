import { beforeEach, describe, expect, it } from 'vitest';
import { Ciclo } from '../../../dominio/ciclo.js';
import {
  CosechaAnteriorAlCierre,
  CosechaDeCicloCerrado,
  OtrosIngresosSinEnlace,
  PrecioDeReferenciaFaltante,
  SubproductoDeCicloCerrado,
  SubproductoFueraDeVentana,
  SubproductoImportanteTrasCierre,
} from '../../../dominio/errores-de-cosechas.js';
import { CiclosEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import { productoDePrueba } from '../../../pruebas/dobles-de-cosechas.js';
import {
  FRIJOL,
  MAIZ,
  OTRO,
  armar,
  auxiliar,
  ciclo,
  configuracion,
  costos,
  dependencias,
  enlaces,
  operador,
  producto,
  publicador,
  registrar,
  usarDependencias,
} from '../../../pruebas/escenario-de-cosechas.soporte.js';
import { AnularCosecha } from './anular-cosecha.js';

const rastrojo = productoDePrueba({
  articuloId: OTRO,
  papel: 'subproducto',
  precioDeReferencia: '10',
  costosDeVentaEstimados: '10',
  cuentaEnProduccion: false,
});

/** El ciclo de la prueba, ya cerrado el 2026-09-20; hoy es el 2026-10-01. */
function cerrarElCiclo(): void {
  const cerrado = Ciclo.reconstruir({ ...ciclo.instantanea(), estado: 'cerrado', fechaDeCierre: '2026-09-20' });
  usarDependencias({ ...dependencias, ciclos: new CiclosEnMemoria([cerrado]) });
}

const rastrojoCerrado = (cantidad = '50', fecha = '2026-09-25') =>
  registrar({ fecha, renglones: [producto(OTRO, { cantidad })] });

const parametros = (cambios: Partial<typeof configuracion.parametros>) => {
  configuracion.parametros = { ...configuracion.parametros, ...cambios };
};

beforeEach(() => {
  armar([
    productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '200' }),
    productoDePrueba({ articuloId: FRIJOL, papel: 'coproducto', precioDeReferencia: '600', cuentaEnProduccion: false }),
    rastrojo,
  ]);
  cerrarElCiclo();
});

describe('subproducto con el ciclo cerrado y rechazar (lo predeterminado)', () => {
  it('se rechaza con el aviso de vender directo en Ventas', async () => {
    await expect(rastrojoCerrado()).rejects.toThrow(SubproductoDeCicloCerrado);
  });
});

describe('subproducto con el ciclo cerrado y costo_cero', () => {
  beforeEach(() => parametros({ subproductoTrasCierre: 'costo_cero' }));

  it('entra a la bodega a costo cero, sin fila en el auxiliar y sin cambiar el ciclo', async () => {
    costos.valor = { totalCentavos: 1_000_000, subproductosCentavos: 0 };

    const cosecha = await rastrojoCerrado();

    expect(cosecha).toMatchObject({ costoTotal: '0.00', valuacion: 'costo' });
    expect(cosecha.renglones[0]!.cantidad).toBe('50.0000');
    expect(auxiliar.filas).toEqual([]);
  });

  it('con el ciclo cerrado rige solo subproducto_tras_cierre, aunque subproducto_aparte sea rechazar', async () => {
    parametros({ subproductoAparte: 'rechazar' });
    costos.valor = { totalCentavos: 1_000_000, subproductosCentavos: 0 };

    await expect(rastrojoCerrado()).resolves.toMatchObject({ costoTotal: '0.00' });
  });

  it('si pasa del umbral de poca importancia se rechaza', async () => {
    costos.valor = { totalCentavos: 10_000, subproductosCentavos: 0 };

    await expect(rastrojoCerrado()).rejects.toThrow(SubproductoImportanteTrasCierre);
  });
});

describe('subproducto sin precio de referencia con el ciclo cerrado y costo_cero', () => {
  it('se rechaza: sin valor no se mide la importancia, ni en un siniestro total', async () => {
    armar([productoDePrueba({ articuloId: OTRO, papel: 'subproducto', precioDeReferencia: null })]);
    cerrarElCiclo();
    parametros({ subproductoTrasCierre: 'costo_cero' });
    costos.valor = { totalCentavos: 0, subproductosCentavos: 0 };

    await expect(rastrojoCerrado()).rejects.toThrow(PrecioDeReferenciaFaltante);
    await expect(rastrojoCerrado()).rejects.toThrow('hace falta su precio de referencia');
  });
});

describe('subproducto con el ciclo cerrado y otros_ingresos', () => {
  beforeEach(() => {
    parametros({ subproductoTrasCierre: 'otros_ingresos' });
    costos.valor = { totalCentavos: 1_000_000, subproductosCentavos: 0 };
  });

  it('entra a su valor neto sin tope de saldo, sin tocar el costo del ciclo, y anuncia el valor sin cuenta', async () => {
    costos.costos = { ...costos.costos, saldoCentavos: 0 };

    const cosecha = await rastrojoCerrado();

    expect(cosecha).toMatchObject({ costoTotal: '450.00', valuacion: 'otros_ingresos' });
    expect(cosecha.avisos.map((aviso) => aviso.codigo)).not.toContain('subproducto_importante');
    expect(cosecha.avisos.map((aviso) => aviso.codigo)).not.toContain('subproducto_sin_saldo');
    expect(auxiliar.filas).toEqual([]);
    expect(publicador.publicados[0]!.datos).toMatchObject({ valuacion: 'otros_ingresos' });
    expect(publicador.publicados[0]!.datos).not.toHaveProperty('cuentaDeOtrosIngresosId');
  });

  it('con Contabilidad activa y sin enlace de ninguno de los dos roles se rechaza, sin hablar de cuentas', async () => {
    enlaces.faltan = ['otros_ingresos_de_subproductos', 'otros_ingresos'];

    const error = await rastrojoCerrado().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(OtrosIngresosSinEnlace);
    expect((error as OtrosIngresosSinEnlace).message).toContain('Avise al administrador');
    expect((error as OtrosIngresosSinEnlace).message).not.toContain('cuenta');
    expect((error as OtrosIngresosSinEnlace).detalles).toEqual({
      rolesPorEnlazar: ['otros_ingresos_de_subproductos', 'otros_ingresos'],
    });
    expect(publicador.publicados).toEqual([]);
  });

  it('con Contabilidad apagada, o con el enlace de alguno de los dos roles, entra', async () => {
    enlaces.faltan = [];

    await expect(rastrojoCerrado()).resolves.toMatchObject({ valuacion: 'otros_ingresos' });
  });

  it('con costo cero no se pregunta por el enlace', async () => {
    parametros({ subproductoTrasCierre: 'costo_cero' });
    enlaces.faltan = ['otros_ingresos'];

    await expect(rastrojoCerrado()).resolves.toMatchObject({ valuacion: 'costo' });
  });

  it('un subproducto sin precio de referencia no tiene valor neto', async () => {
    armar([productoDePrueba({ articuloId: OTRO, papel: 'subproducto', precioDeReferencia: null })]);
    parametros({ subproductoTrasCierre: 'otros_ingresos' });
    cerrarElCiclo();

    await expect(rastrojoCerrado()).rejects.toThrow('necesita su precio de referencia');
  });
});

describe('reglas comunes del ciclo cerrado', () => {
  beforeEach(() => parametros({ subproductoTrasCierre: 'costo_cero' }));

  it('un principal, un coproducto o una mezcla siguen pidiendo reabrir el ciclo', async () => {
    await expect(registrar({ renglones: [producto(MAIZ)] })).rejects.toThrow(CosechaDeCicloCerrado);
    await expect(registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] })).rejects.toThrow(
      CosechaDeCicloCerrado,
    );
    await expect(registrar({ renglones: [producto(OTRO), producto(MAIZ)] })).rejects.toThrow(CosechaDeCicloCerrado);
  });

  it('solo se recibe dentro de los días configurados, contados desde el cierre hasta hoy', async () => {
    parametros({ diasSubproductoTrasCierre: 10 });
    await expect(rastrojoCerrado()).rejects.toThrow(SubproductoFueraDeVentana);

    parametros({ diasSubproductoTrasCierre: 11 });
    costos.valor = { totalCentavos: 1_000_000, subproductosCentavos: 0 };
    await expect(rastrojoCerrado()).resolves.toMatchObject({ costoTotal: '0.00' });
  });

  it('no puede tener fecha anterior al cierre', async () => {
    await expect(rastrojoCerrado('50', '2026-09-19')).rejects.toThrow(CosechaAnteriorAlCierre);
  });

  it('un ciclo anulado nunca recibe cosechas', async () => {
    const anulado = Ciclo.reconstruir({ ...ciclo.instantanea(), estado: 'anulado' });
    usarDependencias({ ...dependencias, ciclos: new CiclosEnMemoria([anulado]) });

    await expect(rastrojoCerrado()).rejects.toThrow(CosechaDeCicloCerrado);
  });
});

describe('anular un subproducto recibido tras el cierre', () => {
  beforeEach(() => {
    parametros({ subproductoTrasCierre: 'otros_ingresos' });
    costos.valor = { totalCentavos: 1_000_000, subproductosCentavos: 0 };
  });

  it('se puede anular sin reabrir el ciclo, y anuncia la anulación con la misma valuación', async () => {
    const cosecha = await rastrojoCerrado();

    const anulada = await new AnularCosecha(dependencias).ejecutar(operador, {
      cosechaId: cosecha.id,
      motivo: 'Se pesó dos veces',
      vista: { verCostos: true },
    });

    expect(anulada.estado).toBe('anulada');
    expect(publicador.nombres()).toEqual(['cultivos.cosecha_registrada', 'cultivos.cosecha_anulada']);
    expect(publicador.publicados[1]!.datos).toMatchObject({ valuacion: 'otros_ingresos' });
  });
});

describe('anular una cosecha que ya existía al cerrar el ciclo', () => {
  /** Registra el rastrojo con el ciclo abierto, el mismo día del cierre, y después cierra el ciclo. */
  async function rastrojoDelDiaDelCierre() {
    usarDependencias({ ...dependencias, ciclos: new CiclosEnMemoria([ciclo]) });
    const cosecha = await registrar({ fecha: '2026-09-20', renglones: [producto(OTRO, { cantidad: '50' })] });
    cerrarElCiclo();
    return cosecha;
  }

  const anular = (cosechaId: string) =>
    new AnularCosecha(dependencias).ejecutar(operador, {
      cosechaId,
      motivo: 'Se pesó dos veces',
      vista: { verCostos: true },
    });

  it('con valor neto y su fila en el auxiliar, pide reabrir el ciclo y no toca el auxiliar', async () => {
    parametros({ subproductoAparte: 'valor_neto_con_tope' });
    costos.costos = { ...costos.costos, saldoCentavos: 100_000 };
    const cosecha = await rastrojoDelDiaDelCierre();
    const filas = auxiliar.filas.length;

    await expect(anular(cosecha.id)).rejects.toThrow(CosechaDeCicloCerrado);
    expect(auxiliar.filas).toHaveLength(filas);
  });

  it('sin valor, también pide reabrir el ciclo', async () => {
    parametros({ subproductoAparte: 'sin_valor' });
    const cosecha = await rastrojoDelDiaDelCierre();

    await expect(anular(cosecha.id)).rejects.toThrow(CosechaDeCicloCerrado);
  });

  it('una cosecha recibida tras el cierre se anula sin tocar el auxiliar', async () => {
    parametros({ subproductoTrasCierre: 'costo_cero' });
    costos.valor = { totalCentavos: 1_000_000, subproductosCentavos: 0 };
    const cosecha = await rastrojoCerrado();

    await expect(anular(cosecha.id)).resolves.toMatchObject({ estado: 'anulada' });
    expect(auxiliar.filas).toEqual([]);
  });
});

describe('siniestro total: ciclo cerrado sin cosecha del principal', () => {
  beforeEach(() => {
    costos.valor = { totalCentavos: 0, subproductosCentavos: 0 };
  });

  it('con costo_cero todo subproducto es importante y se rechaza con el mensaje de la venta directa', async () => {
    parametros({ subproductoTrasCierre: 'costo_cero' });

    await expect(rastrojoCerrado()).rejects.toThrow(SubproductoImportanteTrasCierre);
    await expect(rastrojoCerrado()).rejects.toThrow('Véndalo directo como otro ingreso');
  });

  it('con otros_ingresos entra normal, porque no depende del umbral', async () => {
    parametros({ subproductoTrasCierre: 'otros_ingresos' });

    await expect(rastrojoCerrado()).resolves.toMatchObject({ valuacion: 'otros_ingresos' });
  });
});
