/**
 * FEL-C18A: la sustituta de otro mes frente al resto del libro y de la SAT: no se cuenta dos veces, se importa sin
 * chocar, se comprueba en la conciliación y un servicio cobrado tarde lo decide el contador.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { MotorDePrueba, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  filaDeEmitidos,
  listarEmitidos,
  subirEmitidos,
  xlsDeEmitidos,
} from './soporte/escenario-de-bandeja-de-ventas.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { documentoDeVentaDePrueba, NIT_DEL_CLIENTE, RUTA_DOCUMENTOS_DE_VENTA } from './soporte/escenario-de-ventas.js';
import { sustituirFactura, type VentaCertificadaEnLaSat } from './ventas-con-aceptacion.soporte.js';
import { prepararConCertificador, type EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { rechazadaDelMesPasado } from './ventas-rechazada-de-otro-mes.soporte.js';
import { fijarTopeDeCobroDirecto, P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;
let nit: string;
let conceptoId: string;

const PERIODO = HOY.slice(0, 7);

async function crearConcepto(tipo: 'bien' | 'servicio'): Promise<string> {
  const creado = await e.cuenta.propietario.post('/api/libro-de-ventas/conceptos-de-ingreso', {
    ...{ nombre: `Concepto de ${tipo} C18A`, tipo, activo: true },
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id;
}

beforeAll(async () => {
  await vaciarSolicitudes();
  e = await prepararConCertificador(entorno, 'sustitutaenellibro');
  motor = new MotorDePrueba();
  conceptoId = await crearConcepto('bien');
  const [conexion] = await comoPropietario<{ nit_del_emisor: string }>(
    'select nit_del_emisor from facturacion_fel.conexiones where id = $1',
    [e.conexionId],
  );
  nit = conexion!.nit_del_emisor;
});

const registrarAMano = (autorizacion: string, numero: string) =>
  e.cuenta.propietario.post(
    RUTA_DOCUMENTOS_DE_VENTA,
    documentoDeVentaDePrueba({ clienteId: e.clienteId, conceptoId } as never, {
      ...{ tipoDte: 'FACT', serie: 'PORTAL', numero, autorizacionFel: autorizacion },
    }),
  );

const sustitutaPorFuera = (venta: VentaCertificadaEnLaSat, autorizacion: string, numero: string) =>
  e.dueno.post(`${VENTAS}/${venta.ventaId}/sustituta-externa`, {
    ...{ serie: 'PORTAL', numero, autorizacion, fechaDeEmision: HOY },
  });

const filaDe = (autorizacion: string, serie: string, numero: string) =>
  filaDeEmitidos({
    ...{ 'Número de Autorización': autorizacion, Serie: serie, 'Número del DTE': numero },
    ...{ 'NIT del emisor': nit, 'ID del receptor': NIT_DEL_CLIENTE },
  });

const importar = async (...filas: string[][]) => {
  const respuesta = await subirEmitidos(e.cuenta.propietario, xlsDeEmitidos(filas));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const cuadreDelMes = async () => (await e.cuenta.propietario.get(`/api/libro-de-ventas/cuadre/${PERIODO}`)).cuerpo;

const estadoEnLaBandeja = async (autorizacion: string) =>
  (await listarEmitidos(e.cuenta.propietario, '?limite=100')).find(
    (fila) => fila.autorizacionFel.toLowerCase() === autorizacion.toLowerCase(),
  )?.estado;

describe('la sustituta que ya está en el libro', () => {
  it('no se anota otra vez: se anula primero el otro registro', async () => {
    const venta = await rechazadaDelMesPasado(e, motor);
    const autorizacion = randomUUID();
    const aMano = await registrarAMano(autorizacion, '501');
    expect(aMano.estado, JSON.stringify(aMano.cuerpo)).toBe(201);

    const repetida = await sustitutaPorFuera(venta, autorizacion, '501');
    expect(repetida.cuerpo.error?.codigo, JSON.stringify(repetida.cuerpo)).toBe('sustituta_ya_registrada');
    expect(repetida.cuerpo.error.mensaje).toContain('PORTAL-501');

    const anulada = await e.cuenta.propietario.post(`${RUTA_DOCUMENTOS_DE_VENTA}/${aMano.cuerpo.documento.id}/anular`, {
      ...{ causa: 'error_de_captura', motivo: 'Era la sustituta' },
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    const respuesta = await sustitutaPorFuera(venta, autorizacion, '501');
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });

  it('registrarla y anotarla a la vez deja solo una de las dos', async () => {
    const venta = await rechazadaDelMesPasado(e, motor);
    const autorizacion = randomUUID();

    const respuestas = await Promise.all([
      registrarAMano(autorizacion, '502'),
      sustitutaPorFuera(venta, autorizacion, '502'),
    ]);

    expect(
      respuestas.filter(({ estado }) => estado < 300),
      JSON.stringify(respuestas),
    ).toHaveLength(1);
  });
});

describe('la sustituta frente a la SAT', () => {
  const autorizacion = randomUUID();
  let venta: VentaCertificadaEnLaSat;

  it('la que no está en lo importado sale en «sin DTE» y no se afirma que esté allá', async () => {
    venta = await rechazadaDelMesPasado(e, motor);
    expect((await sustitutaPorFuera(venta, autorizacion, '601')).estado).toBe(200);
    await importar(filaDe(randomUUID(), 'OTRA', '1'));

    const cuadre = await cuadreDelMes();

    expect(cuadre.sinDte.filas, JSON.stringify(cuadre)).toContainEqual(
      expect.objectContaining({ serie: 'PORTAL', numero: '601', fechaEmision: HOY }),
    );
    expect(cuadre.cuadra).toBe(false);
  });

  it('al importar la rechazada y la sustituta en el mismo archivo, descarta una y enlaza la otra', async () => {
    await importar(filaDe(venta.autorizacion, venta.serie, venta.numero), filaDe(autorizacion, 'PORTAL', '601'));

    expect(await estadoEnLaBandeja(venta.autorizacion)).toBe('descartado');
    expect(await estadoEnLaBandeja(autorizacion)).toBe('registrado');
    const cuadre = await cuadreDelMes();
    expect(cuadre.sinDte.filas.map((fila: { numero: string }) => fila.numero)).not.toContain('601');
    expect(cuadre.deOtroMes.join(' ')).toContain('Sobra IVA');
  });
});

describe('un servicio cobrado después del mes en que se prestó', () => {
  it('no se sustituye sin el contador, aunque ya no se deba', async () => {
    const servicio = await e.cuenta.propietario.post(`/api/${P}/productos`, {
      ...{ nombre: 'Flete C18A', codigo: null, tipo: 'servicio', articuloId: null, descarga: null, precio: '112.00' },
      ...{ categoriaDeVenta: null, conceptoDeIngresoId: await crearConcepto('servicio'), claseFiscal: 'gravada' },
      ...{ activo: true, componentes: [] },
    });
    expect(servicio.estado, JSON.stringify(servicio.cuerpo)).toBe(201);
    const venta = await rechazadaDelMesPasado(e, motor, {
      ...{ lineas: [{ productoId: servicio.cuerpo.id, cantidad: '1' }], pagos: [], condicion: 'credito' },
    });
    const [fila] = await comoPropietario<{ cargo_id: string }>(
      'select cargo_id from cuentas_por_cobrar.ventas where id = $1',
      [venta.ventaId],
    );
    await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 1000);
    const cobro = await e.cuenta.propietario.post(`/api/${P}/cobros`, {
      ...{ clienteId: e.clienteId, forma: 'directo', medio: 'transferencia', referencia: 'T-18A' },
      ...{ monto: '112.00', fecha: HOY, aplicaciones: [{ cargoId: fila!.cargo_id, monto: '112.00' }] },
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);

    const respuesta = await sustituirFactura(e, venta.ventaId);

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('servicio_sin_cobrar');
  });
});
