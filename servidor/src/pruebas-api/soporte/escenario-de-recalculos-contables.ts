/**
 * Cultivos, Inventarios y Contabilidad completos para los recálculos y los cierres de CU-CT-c: cuentas por rol y por tipo
 * de inventario, dos cultivos con su cuenta «en proceso», y los ayudantes para aplicar, poner un flete, cerrar y revisar
 * que el mayor siga al kardex y al auxiliar.
 */
import { expect } from 'vitest';
import { crearArticuloDe } from '../cultivos.soporte.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './contabilidad-de-modulos.js';
import { exigirCuadrePorTipo } from './cuadre-por-tipo.js';
import type { EntornoApi } from './entorno-api.js';
import {
  RUTA_DE_CICLOS,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './escenario-de-ciclos.js';
import { haceDias } from './escenario-de-documentos.js';
import { enlazar, prepararHechosDeInventarios } from './escenario-de-hechos-de-inventarios.js';
import { comprar, costoAdicional, nota, rebajar } from './escenario-de-notas.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './escenario-de-parcelas.js';

const RUTA_DE_APLICACIONES = '/api/cultivos/aplicaciones';
const AUXILIAR = `select coalesce((sum(monto) * 100)::bigint, 0)::text as centavos from cultivos.costos_del_ciclo
  where empresa_id = $1 and fecha <= $2::date`;
const EN_PROCESO = `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::bigint::text as centavos
   from contabilidad.lineas_de_partida l
   join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
  where l.empresa_id = $1 and l.cuenta_id = any($3::uuid[]) and p.estado = 'contabilizada' and p.fecha <= $2::date`;

type Respuesta = { estado: number; cuerpo: unknown };
const exigir = (respuesta: Respuesta, estado = 201) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

export async function armarRecalculosContables(entorno: EntornoApi, sufijo: string) {
  const h = await prepararHechosDeInventarios(entorno, sufijo, { modulosExtra: ['parcelas', 'cultivos'] });
  const { propietario } = h;
  const { cuenta } = h.e;
  const bodegaId = h.e.bodegaId;
  let contador = 0;

  async function crear(ruta: string, cuerpo: object): Promise<string> {
    const creado = await propietario.post(ruta, cuerpo);
    exigir(creado);
    return creado.cuerpo.id as string;
  }
  const crearCultivo = (nombre: string) =>
    crear('/api/cultivos/cultivos', { nombre, clase: 'anual', diasDeCiclo: 120, activo: true });
  const siembras: EscenarioDeSiembras = {
    cuenta,
    localidadId: await crearLocalidadDePrueba(propietario, 'REC-1'),
    tipoId: await tipoDeParcelaDePrueba(propietario),
    anualId: await crearCultivo('Maíz'),
    permanenteId: '',
  };
  const sorgoId = await crearCultivo('Sorgo');
  const rubroId = await crear('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true });

  async function cuentaDe(codigo: string, nombre: string, rubro: string): Promise<string> {
    const resultados = rubro !== 'inventarios';
    return crear('/api/contabilidad/cuentas', {
      ...{ codigo, nombre, rubro, esDeDetalle: true, naturaleza: 'deudora', claseDeFlujo: 'operacion' },
      tipo: resultados ? 'resultados' : 'balance',
    });
  }
  async function enlace(rol: string, cuentaId: string, llave: string | null = null): Promise<void> {
    exigir(await enlazar(propietario, rol, { cuentaId, llave }), 200);
  }
  await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '2', nombre: 'Siembras', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' },
  });
  const cuentas = {
    materia: await cuentaDe('2.1', 'Materia prima', 'inventarios'),
    producto: await cuentaDe('2.2', 'Producto terminado', 'inventarios'),
    enProceso: await crearCuentaDeDetalle(propietario, { codigo: '2.3', nombre: 'En proceso' }),
    enProcesoSorgo: await crearCuentaDeDetalle(propietario, { codigo: '2.4', nombre: 'En proceso de sorgo' }),
    variacion: await cuentaDe('6.7', 'Variación de producción', 'gastos_de_administracion'),
    deterioro: await cuentaDe('6.8', 'Deterioro agrícola', 'gastos_de_administracion'),
  };
  await enlace('inventario', cuentas.materia, 'materia_prima');
  await enlace('inventario', cuentas.producto, 'producto_terminado');
  await enlace('cultivos_en_proceso', cuentas.enProceso, siembras.anualId);
  await enlace('variacion_de_produccion_agricola', cuentas.variacion);
  await enlace('deterioro_de_produccion_agricola', cuentas.deterioro);

  async function nuevoCiclo(cultivoId = siembras.anualId): Promise<{ cicloId: string; parcelaId: string }> {
    contador += 1;
    const parcelaId = await crearParcelaSembrable(siembras, { codigo: `RC-${contador}`, uso: 'cultivo_anual' });
    const cuerpo = cuerpoDeCiclo(siembras, parcelaId, {
      ...{ codigo: `RC-C${contador}`, cultivoId, produccionEsperada: '36000', fechaDeSiembraPlaneada: '2026-02-01' },
      parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
    });
    return { cicloId: await crear(RUTA_DE_CICLOS, cuerpo), parcelaId };
  }

  /** Un insumo nuevo: 100 unidades compradas hace veinte días a Q2.00, con su línea del libro. */
  async function insumo(dias = 20): Promise<{ articuloId: string; entradaId: string; facturaId: string }> {
    const articuloId = await crearArticuloDe(cuenta, h.e.referencias, { tipoDeInventario: 'materia_prima' });
    const compra = await comprar(h.e, articuloId, { cantidad: '100', costo: 200, dias });
    return { articuloId, entradaId: compra.entradaId as string, facturaId: compra.documentoId };
  }

  /** El lote de un artículo que maneja lotes (el de su cosecha); nulo si no maneja. */
  async function loteDe(articuloId: string): Promise<string | null> {
    const [lote] = await comoPropietario<{ id: string }>('select id from inventarios.lotes where articulo_id = $1', [
      articuloId,
    ]);
    return lote?.id ?? null;
  }

  async function aplicar(cicloId: string, articuloId: string, { cantidad = '40', fecha = haceDias(10) } = {}) {
    const renglones = [{ articuloId, cantidad, loteId: await loteDe(articuloId) }];
    return crear(RUTA_DE_APLICACIONES, { cicloId, fecha, bodegaId, rubroId, renglones });
  }

  /** Un costo adicional con soporte escrito; por omisión Q30.00, del propietario, hace tres días. */
  async function flete(entradaIds: string[], { monto = '30.00', quien = propietario, dias = 3 } = {}): Promise<string> {
    const escenario = { ...h.e, cuenta: { ...cuenta, propietario: quien } };
    const creado = await costoAdicional(escenario, { entradaIds, monto, dias });
    exigir(creado);
    return creado.cuerpo.id as string;
  }

  async function anular(ruta: string): Promise<void> {
    exigir(await propietario.post(`${ruta}/anular`, { motivo: 'Se anotó mal' }), 200);
  }
  /** La nota de crédito se registra hoy; la rebaja, por omisión, con fecha de hace tres días. */
  async function rebaja(facturaId: string, monto: string, dias?: number): Promise<string> {
    const { lineaIds } = await nota(h.e, facturaId, Number(monto));
    const creada = await rebajar(h.e, { lineaId: lineaIds[0]!, monto, dias });
    exigir(creada);
    return creada.cuerpo.id as string;
  }
  const anularRebaja = (id: string) => anular(`/api/inventarios/rebajas-de-costo/${id}`);
  const anularFlete = (id: string) => anular(`/api/inventarios/costos-adicionales/${id}`);
  const anularAplicacion = (id: string) => anular(`${RUTA_DE_APLICACIONES}/${id}`);

  /** El saldo de «materia prima», «en proceso» y variación, en centavos. */
  const saldos = () => Promise.all([cuentas.materia, cuentas.enProceso, cuentas.variacion].map(saldoDeLaCuenta));

  async function cambios(trabajo: () => Promise<unknown>): Promise<number[]> {
    const antes = await saldos();
    await trabajo();
    return (await saldos()).map((saldo, indice) => saldo - antes[indice]!);
  }

  async function auxiliar(cicloId: string): Promise<number> {
    const [fila] = await comoPropietario<{ centavos: string }>(
      'select coalesce((sum(monto) * 100)::bigint, 0)::text as centavos from cultivos.costos_del_ciclo where ciclo_id = $1',
      [cicloId],
    );
    return Number(fila!.centavos);
  }

  async function hechos(nombre: string): Promise<Array<{ estado: string; error_codigo: string | null }>> {
    return comoPropietario(
      `select estado, error_codigo from contabilidad.hechos where empresa_id = $1 and nombre = $2
        order by procesado_en`,
      [cuenta.empresaId, nombre],
    );
  }

  /** En cada fecha con movimientos: inventario por tipo = kardex, y «en proceso» = auxiliar de los ciclos. */
  async function exigirCuadres(desde = '1900-01-01'): Promise<void> {
    const porTipo = { materia_prima: cuentas.materia, producto_terminado: cuentas.producto };
    await exigirCuadrePorTipo(cuenta.empresaId, porTipo, desde);
    const fechas = await comoPropietario<{ fecha: string }>(
      `select fecha::text as fecha from cultivos.costos_del_ciclo where empresa_id = $1 and fecha >= $2::date
        group by fecha order by fecha`,
      [cuenta.empresaId, desde],
    );
    for (const { fecha } of fechas) {
      const enProceso = [cuentas.enProceso, cuentas.enProcesoSorgo];
      const [mayor] = await comoPropietario<{ centavos: string }>(EN_PROCESO, [cuenta.empresaId, fecha, enProceso]);
      const [libro] = await comoPropietario<{ centavos: string }>(AUXILIAR, [cuenta.empresaId, fecha]);
      expect(Number(mayor!.centavos), `en proceso al ${fecha}`).toBe(Number(libro!.centavos));
    }
  }

  async function cosechar(cicloId: string, articuloId: string, cantidad = '100'): Promise<string> {
    return crear('/api/cultivos/cosechas', {
      ...{ cicloId, fecha: haceDias(6), bodegaId },
      renglones: [{ articuloId, cantidad, metodoDeMedicion: 'bascula' }],
    });
  }

  /** Un producto del cultivo con su precio de referencia. */
  async function producto(precioDeReferencia = '2.50', cultivoId = siembras.anualId): Promise<string> {
    const articuloId = await crearArticuloDe(cuenta, h.e.referencias, {
      tipoDeInventario: 'producto_terminado',
      manejaLotes: true,
    });
    exigir(
      await propietario.put(`/api/cultivos/cultivos/${cultivoId}/productos`, {
        productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia }],
      }),
      200,
    );
    return articuloId;
  }

  /** Cosecha 100 unidades de un producto nuevo (un ciclo sin cosecha ni pérdida no cierra) y cierra. */
  /** Devuelve la cosecha que hizo, por si hay que anularla. */
  async function cerrar(cicloId: string, fecha = haceDias(5)): Promise<string> {
    const cosechaId = await cosechar(cicloId, await producto());
    await cerrarSinCosechar(cicloId, fecha);
    return cosechaId;
  }
  async function cerrarSinCosechar(cicloId: string, fecha = haceDias(5)): Promise<void> {
    exigir(await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha }), 200);
  }
  const anularCosecha = (id: string) => anular(`/api/cultivos/cosechas/${id}`);
  async function reabrir(cicloId: string): Promise<void> {
    exigir(await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltó un costo' }), 200);
  }
  async function dividir(cicloId: string, parcelaId: string, cantidad = '1000'): Promise<string> {
    contador += 1;
    const division = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, {
      ...{ fecha: haceDias(8), codigo: `RC-N${contador}`, nombre: 'Para silo' },
      parcelas: [{ parcelaId, cantidad, unidad: 'm2' }],
    });
    exigir(division);
    return division.cuerpo.cicloNuevoId as string;
  }

  const reprocesar = async () => exigir(await propietario.post('/api/contabilidad/hechos/reprocesar', {}), 200);

  return {
    ...{ h, propietario, cuentas, siembras, sorgoId, bodegaId, rubroId, enlace, nuevoCiclo, insumo, aplicar, flete },
    ...{ rebaja, anularRebaja },
    ...{ anular, anularFlete, anularAplicacion, saldos, cambios, auxiliar, hechos, exigirCuadres, cosechar, producto },
    ...{ loteDe, anularCosecha, cerrar, cerrarSinCosechar, reabrir, dividir, reprocesar, haceDias },
  };
}
