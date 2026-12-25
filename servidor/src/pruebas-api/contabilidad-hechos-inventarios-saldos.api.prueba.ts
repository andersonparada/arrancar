/**
 * Lo que Inventarios le responde a Contabilidad (saldos por auxiliar y compras sin recibir), el tipo del artículo con
 * mercadería en camino, el error de registro y la línea marcada con Inventarios apagado (CT-INV-a), con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/contabilidad.contratos.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { primerDiaDelMes, sumarMeses } from '../modulos/inventarios/dominio/cierre/meses.js';
import { datosDeArticulo } from './inventarios.soporte.js';
import { hallazgosDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo, crearBodega, salida } from './soporte/escenario-de-kardex.js';
import { comprar, factura } from './soporte/escenario-de-notas.js';
import {
  lineaDeInventario,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  RUTA_POR_RECIBIR,
} from './soporte/escenario-de-recepciones.js';
import { fijarTransito, trasladar } from './soporte/escenario-de-traslados.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { enElInstante } from './soporte/reloj.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'hechosinvsaldos');
});

/** Lo que Inventarios contesta a la fecha, como lo pregunta la apertura o el cierre. */
async function saldosDeInventarios(fecha: string) {
  const operador = await operadorDeLaCuenta(h.e.cuenta);
  const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha, proposito: 'cuadratura' }),
  );
  return respuestas.find(({ modulo }) => modulo === 'inventarios')!.respuesta;
}

const enElPuente = async (fecha: string) =>
  (await saldosDeInventarios(fecha)).lineas.find(({ rol }) => rol === 'puente_compras_de_inventario')?.montoCentavos ??
  0;

/** Una factura de Q1,000.00 más IVA emitida hace `dias` días; devuelve su línea. */
async function compraSinRecibir(dias: number): Promise<string> {
  const { lineaIds } = await registrarDocumento(h.e, {
    fechaEmision: haceDias(dias),
    lineas: [lineaDeInventario(h.e, '1120.00')],
  });
  return lineaIds[0]!;
}

describe('compras sin recibir y puente a una fecha', () => {
  it('la vieja ya recibida no se avisa y la vieja pendiente sí', async () => {
    const recibida = await compraSinRecibir(45);
    const renglon = renglonDeRecepcion(h.e, recibida, { cantidad: '10', monto: '1000.00' });
    expect((await recibir(h.e, [renglon], { fecha: HOY })).estado).toBe(201);

    expect((await saldosDeInventarios(HOY)).pendientes).toEqual([]);

    await compraSinRecibir(40);

    expect((await saldosDeInventarios(HOY)).pendientes).toEqual([
      expect.stringContaining('Compras sin recibir por más de 30 días: 1'),
    ]);
  });

  it('un descarte posterior al corte no cambia el puente del corte', async () => {
    const corte = haceDias(5);
    const antes = await enElPuente(corte);
    const lineaId = await compraSinRecibir(10);

    await h.propietario.post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar`, { motivo: 'Era gasto' });

    expect(await enElPuente(corte)).toBe(antes + 100_000);
    expect(await enElPuente(HOY)).toBe(await h.saldo('puente'));
  });
});

describe('quien pregunta con una sola bodega asignada', () => {
  it('recibe el inventario de toda la empresa y la revisión no inventa diferencias', async () => {
    const otraBodega = await crearBodega(h.propietario);
    const articulo = await crearArticulo(h.propietario, h.e.referencias);
    await comprar(h.e, articulo, { cantidad: '10', costo: 500 });
    await trasladar(h.propietario, {
      origen: h.e.bodegaId,
      destino: otraBodega,
      fecha: HOY,
      renglones: [{ articuloId: articulo, cantidad: '10' }],
    });
    const contador = await crearUsuarioConPermisos(entorno, h.e.cuenta, {
      nombres: 'Contador de una',
      apellidos: 'Bodega',
      permisos: [
        'contabilidad.periodos.ver',
        'contabilidad.periodos.cerrar',
        'inventarios.costos.ver',
        'inventarios.bodegas.ver',
      ],
    });
    const id = (await contador.get('/api/sesion')).cuerpo.usuario.id as string;
    const asignada = await h.propietario.put(`/api/inventarios/bodegas/accesos/${id}`, {
      bodegaIds: [h.e.bodegaId],
    });
    expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(200);

    expect(await hallazgosDeLaCuenta(contador, '1.1 Inventario')).toEqual([]);
  });
});

describe('tipo de inventario del artículo', () => {
  const cambiarASuministros = (articuloId: string) =>
    h.propietario.put(
      `/api/inventarios/articulos/${articuloId}`,
      datosDeArticulo(h.e.referencias, { tipoDeInventario: 'suministros' }),
    );

  it('no cambia con la existencia en tránsito', async () => {
    await fijarTransito(entorno, h.e, true);
    const articulo = await crearArticulo(h.propietario, h.e.referencias);
    await comprar(h.e, articulo, { cantidad: '10', costo: 500 });
    const enviado = await trasladar(h.propietario, {
      origen: h.e.bodegaId,
      destino: await crearBodega(h.propietario),
      fecha: HOY,
      renglones: [{ articuloId: articulo, cantidad: '10' }],
    });
    expect(enviado.cuerpo).toMatchObject({ estadoDeTraslado: 'en_transito' });

    const cambio = await cambiarASuministros(articulo);

    expect([cambio.estado, cambio.cuerpo.error.codigo]).toEqual([409, 'tipo_de_inventario_fijo']);
    expect(cambio.cuerpo.error.detalles).toEqual({ campo: 'tipoDeInventario' });
    await fijarTransito(entorno, h.e, false);
  });

  it('cambiado a la vez que una recepción, el valor queda en la cuenta del tipo con que entró', async () => {
    const cliente = h.propietario;
    const cuenta = await cliente.post('/api/contabilidad/cuentas', {
      ...{ codigo: '1.9', nombre: 'Suministros', rubro: 'inventarios', esDeDetalle: true },
      ...{ naturaleza: 'deudora', tipo: 'balance', claseDeFlujo: 'operacion' },
    });
    await enlazar(cliente, 'inventario', { llave: 'suministros', cuentaId: cuenta.cuerpo.id });
    const articulo = await crearArticulo(cliente, h.e.referencias);
    const { lineaIds } = await factura(h.e, 700);
    const renglon = renglonDeRecepcion(h.e, lineaIds[0]!, { cantidad: '10', monto: '700.00', articuloId: articulo });

    const [recepcion, cambio] = await Promise.all([
      recibir(h.e, [renglon], { fecha: HOY }),
      cambiarASuministros(articulo),
    ]);

    expect(recepcion.estado, JSON.stringify(recepcion.cuerpo)).toBe(201);
    expect([200, 409]).toContain(cambio.estado);
    const tipoFinal = cambio.estado === 200 ? 'suministros' : 'mercaderia';
    const porTipo = (await saldosDeInventarios(HOY)).lineas.filter(({ rol }) => rol === 'inventario');
    expect(await hallazgosDeLaCuenta(cliente, '1.9 Suministros'), tipoFinal).toEqual([]);
    expect(await hallazgosDeLaCuenta(cliente, '1.1 Inventario'), JSON.stringify(porTipo)).toEqual([]);
  });
});

/** Los meses se cierran en orden, desde el inicio de la empresa (enero de 2026). */
async function cerrarHasta(ultimo: string): Promise<void> {
  for (let mes = '2026-01-01'; mes <= ultimo; mes = sumarMeses(mes, 1)) {
    const cierre = await cerrarMes(h.propietario, mes);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  }
}

describe('error de registro de una salida de un mes cerrado', () => {
  it('devuelve la mercadería y revierte el gasto en el mismo ejercicio', async () => {
    const articulo = await crearArticulo(h.propietario, h.e.referencias);
    // La salida es de un mes anterior al del registro y del mismo ejercicio; en enero y febrero, ambos del año pasado.
    const registro = HOY.slice(5, 7) > '02' ? HOY : `${Number(HOY.slice(0, 4)) - 1}-12-15`;
    const fecha = haceDias(40, registro);
    const dias = (Date.parse(HOY) - Date.parse(fecha)) / 86_400_000 + 5;
    await comprar(h.e, articulo, { cantidad: '10', costo: 1000, dias });
    const gasto = await salida(h.propietario, h.e, {
      bodegaId: h.e.bodegaId,
      fecha,
      renglones: [{ articuloId: articulo, cantidad: '4' }],
    });
    expect(gasto.estado, JSON.stringify(gasto.cuerpo)).toBe(201);
    await cerrarHasta(primerDiaDelMes(fecha));
    const aprobador = await crearUsuarioConPermisos(entorno, h.e.cuenta, {
      nombres: 'Aprueba errores',
      apellidos: 'Contables',
      permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar', 'inventarios.bodegas.ver-todas'],
    });
    const movimientoId = gasto.cuerpo.renglones[0].movimientoId;

    const registrarElError = async () => {
      const ajuste = await registrarAjuste(h.propietario, {
        bodegaId: h.e.bodegaId,
        fecha: registro,
        lineas: [
          { articuloId: articulo, cantidad: '4', causa: 'error_de_registro', movimientoDeOrigenId: movimientoId },
        ],
      });
      expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(201);
      const aprobado = await aprobarAjuste(aprobador, ajuste.cuerpo.id);
      expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    };
    const cambio = await h.cambios(['inventario', 'gasto', 'ingresos'], () =>
      enElInstante(registro === HOY ? undefined : `${registro}T18:00:00.000Z`, registrarElError),
    );

    expect(cambio).toEqual([40_000, -40_000, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('línea marcada con Inventarios apagado', () => {
  it('va al gasto y no al puente', async () => {
    const apagado = await entorno.soporte.delete(`/api/plataforma/cuentas/${h.e.cuenta.cuentaId}/modulos/inventarios`);
    expect(apagado.estado, JSON.stringify(apagado.cuerpo)).toBeLessThan(300);

    const cambio = await h.cambios(['puente', 'gasto'], () => compraSinRecibir(2));

    expect(cambio).toEqual([0, 100_000]);
  });
});
