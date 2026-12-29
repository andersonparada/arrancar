/**
 * FEL-C9: lo que se hace al momento con receta, vendido con certificador: su descarga, su costo, su factura, su
 * anulación antes de certificar y sus partidas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { enlazar, prepararCuentas } from './soporte/escenario-de-hechos-de-inventarios.js';
import {
  bananaSplit,
  existencias,
  lineasDe,
  preparacionesDe,
  type EscenarioConReceta,
} from './soporte/escenario-de-venta-con-receta.js';
import {
  prepararConCertificador,
  solicitudDe,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { salidasDe } from './ventas-con-descarga.soporte.js';
import { anular } from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let receta: EscenarioConReceta;
let concepto: string;
let cuentas: Record<string, string>;

const DE_LA_VENTA = [
  'caja_de_ventas',
  'clientes',
  'ingresos_por_ventas',
  'iva_debito_fiscal',
  'ventas_por_certificar',
] as const;

/** Códigos libres después de los de Inventarios, dentro de la máscara. */
const CODIGOS = {
  caja_de_ventas: '1.8',
  clientes: '1.9',
  ingresos_por_ventas: '6.7',
  iva_debito_fiscal: '2.1',
  ventas_por_certificar: '2.2',
};

async function iniciarContabilidad(): Promise<void> {
  const fecha = `${new Date().getFullYear()}-01-01`;
  await fijarElInicioDeLaEmpresa(e.cuenta, fecha);
  const inicio = await e.cuenta.propietario.put('/api/contabilidad/inicio', {
    ...{ fecha, caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  cuentas = await prepararCuentas(e.cuenta.propietario);
  const pasivo = { codigo: '2', nombre: 'Pasivo', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' };
  await e.cuenta.propietario.post('/api/contabilidad/cuentas', pasivo);
  for (const rol of DE_LA_VENTA) {
    const resultados = rol === 'ingresos_por_ventas';
    cuentas[rol] = await crearCuentaDeDetalle(e.cuenta.propietario, {
      ...{ codigo: CODIGOS[rol], nombre: rol, resultados, naturaleza: resultados ? 'acreedora' : 'deudora' },
    });
    const enlace = await enlazar(e.cuenta.propietario, rol, { cuentaId: cuentas[rol]! });
    expect(enlace.estado, `${rol}: ${JSON.stringify(enlace.cuerpo)}`).toBe(200);
  }
}

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'Recetascertificadas', ['produccion', 'contabilidad']);
  const lista = (await e.cuenta.propietario.get('/api/inventarios/unidades')).cuerpo as {
    id: string;
    nombre: string;
  }[];
  const de = (unidad: string) => lista.find((u) => u.nombre === unidad)!.id;
  const unidades = { libra: e.referencias.unidadBaseId, unidad: de('Unidad'), onza: de('Onza') };
  receta = { ...e, unidades };
  concepto = (
    await comoPropietario<{ id: string }>(
      'select concepto_de_ingreso_id as id from cuentas_por_cobrar.productos where id = $1',
      [e.maizId],
    )
  )[0]!.id;
  await iniciarContabilidad();
});

async function platillo(opciones: { sinVainilla?: boolean } = {}) {
  const split = await bananaSplit(receta, opciones);
  // Para facturarlo necesita concepto de ingreso.
  await comoPropietario('update cuentas_por_cobrar.productos set concepto_de_ingreso_id = $2 where id = $1', [
    split.productoId,
    concepto,
  ]);
  return split;
}

async function vender(productoId: string) {
  const respuesta = await venderCertificada(e, {
    lineas: [{ productoId, cantidad: '1' }],
    pagos: [{ medioId: e.medios.efectivo, monto: '35.00' }],
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

const saldos = () =>
  Promise.all(['inventario', 'costo', ...DE_LA_VENTA].map((nombre) => saldoDeLaCuenta(cuentas[nombre]!)));

const cambiosDesde = async (antes: number[]) => (await saldos()).map((saldo, i) => saldo - antes[i]!);

async function certificar(): Promise<void> {
  const { dueno } = dependenciasDelMotor(dependenciasCompartidas(), () => undefined);
  const motor = new MotorDePrueba();
  await motor.vuelta({ dueno });
  await motor.vuelta({ dueno });
}

const conError = () =>
  comoPropietario(
    `select nombre, error_codigo, error_detalle from contabilidad.hechos where empresa_id = $1 and estado = 'con_error' and nombre <> 'inventarios.entrada_registrada'`,
    [e.cuenta.empresaId],
  );

describe('vender con certificador lo que se hace al momento', () => {
  it('descarga los ingredientes, asienta su costo y la factura certificada llega al libro', async () => {
    const split = await platillo();
    const antes = await saldos();

    const venta = await vender(split.productoId);

    expect(await lineasDe(venta.id)).toMatchObject([{ descarga: 'receta', estado: 'hecha', costo: '21.83' }]);
    expect(await preparacionesDe(venta.id)).toEqual([{ vigente: true, renglones: 4 }]);
    expect((await solicitudDe(venta.id))!.documento.totalCentavos).toBe(3500);
    await certificar();
    const [inventario, costo, caja, clientes, ingresos, iva, porCertificar] = await cambiosDesde(antes);
    expect([inventario, costo]).toEqual([-2183, 2183]);
    expect([caja, clientes, ingresos, iva]).toEqual([3500, 0, -3125, -375]);
    expect(porCertificar).toBe(0);
    expect(await conError()).toEqual([]);
  });

  it('anulada antes de certificar, los ingredientes vuelven y no queda nada en las cuentas', async () => {
    const split = await platillo();
    const articulos = [split.banano, split.fresa, split.vainilla, split.crema];
    const antes = await saldos();
    const venta = await vender(split.productoId);

    const anulada = await anular(e, venta, { cambios: { mercaderia: { volvio: true } } });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await existencias(articulos)).toEqual([10, 10, 10, 10]);
    expect(await preparacionesDe(venta.id)).toEqual([{ vigente: false, renglones: 4 }]);
    expect((await salidasDe(venta.id)).map((s) => s.estado)).not.toContain('vigente');
    expect((await solicitudDe(venta.id))!.estado).toBe('cancelada');
    expect(await cambiosDesde(antes)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
    expect(await conError()).toEqual([]);
  });

  it('si falta un ingrediente, la venta certificada lo dice y queda por descargar', async () => {
    const split = await platillo({ sinVainilla: true });

    const venta = await vender(split.productoId);

    expect(venta.avisos).toEqual(expect.arrayContaining([expect.stringContaining('falta Helado de vainilla')]));
    expect((await lineasDe(venta.id)).map((l) => l.estado)).toEqual(['pendiente']);
  });
});
