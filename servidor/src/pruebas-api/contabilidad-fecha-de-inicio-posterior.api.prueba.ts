/**
 * CT-FI: lo que quedó fuera por un inicio «posterior» se vuelve a evaluar al cambiar de caso (menos lo anulado y lo
 * resuelto a mano), la contabilidad espera mientras las dos fechas no concuerden, las partidas de una empresa no frenan a
 * otra de la cuenta y con un mes cerrado no se quita la apertura. Las pruebas van en orden.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { iniciarContabilidadDeApertura } from './soporte/escenario-de-apertura-api.js';
import * as carga from './soporte/escenario-de-carga-y-modulos.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { enlazarRol, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const INICIO_DE_LA_EMPRESA = haceDias(90);
const POSTERIOR = haceDias(60);
const NUEVO = haceDias(40);

const entorno = usarEntornoApi();
let e: carga.EmpresaConApertura;
let documentos: DocumentosPorPagarDePrueba;

const reprocesar = () => e.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});

const partidasDe = (documentoId: string) =>
  comoPropietario<{ fecha: string }>(
    `select fecha::text from contabilidad.partidas
      where origen_documento_id = $1 and estado = 'contabilizada'`,
    [documentoId],
  );

const estadoDelHecho = async (documentoId: string) =>
  (
    await comoPropietario<{ estado: string }>(
      `select h.estado from contabilidad.hechos h join core.registro_de_eventos r on r.id = h.evento_id
        where h.nombre = 'libro-de-compras.documento_registrado' and r.datos->>'documentoId' = $1`,
      [documentoId],
    )
  )[0]?.estado;

const inicioContable = (cambios: Record<string, unknown>) => iniciarContabilidadDeApertura(e, cambios);

let vieja: string;
let anulada: string;
let aMano: string;

/**
 * Deja el hecho de la compra como lo deja «Marcar resuelto a mano», que la API solo admite para pagos de anticipos de la
 * apertura: lo que se prueba es que al reabrir no se toque.
 */
const resolverAMano = (documentoId: string) =>
  comoPropietario(
    `update contabilidad.hechos h set estado = 'sin_partida', error_detalle = 'Resuelto a mano: la asentó el contador'
       from core.registro_de_eventos r where r.id = h.evento_id and r.datos->>'documentoId' = $1`,
    [documentoId],
  );

beforeAll(async () => {
  e = await carga.empresaConApertura(entorno, 'ctfiposterior', { cerrada: false });
  carga.esperar(
    await e.propietario.delete(`/api/bancos/saldos-iniciales/${e.pagos.cuentaBancariaId}`, { motivo: 'Fecha' }),
    204,
  );
  carga.esperar(await carga.fecharLaCarga(e, INICIO_DE_LA_EMPRESA));
  carga.esperar(await inicioContable({ fecha: INICIO_DE_LA_EMPRESA }));
  carga.esperar(await carga.cerrar(e));
  carga.esperar(await inicioContable({ caso: 'posterior', fecha: POSTERIOR }));
  const gasto = await e.propietario.post('/api/contabilidad/cuentas', {
    codigo: '1.6',
    nombre: 'Gasto e IVA',
    esDeDetalle: true,
    naturaleza: 'deudora',
    tipo: 'balance',
    rubro: 'efectivo',
    claseDeFlujo: 'efectivo',
  });
  const cuentaId = carga.esperar(gasto, 201).id as string;
  await enlazarRol(e.escenario, { rol: 'gasto_por_concepto', llave: e.escenario.conceptoId, cuentaId });
  await enlazarRol(e.escenario, { rol: 'iva_credito_fiscal', llave: null, cuentaId });
  documentos = new DocumentosPorPagarDePrueba(e.escenario, haceDias(75));
});

describe('una compra anterior a un inicio «posterior» que después deja de serlo', () => {
  it('registrada antes de armar la apertura, queda anterior al inicio', async () => {
    carga.esperar(await carga.reabrir(e));
    carga.esperar(await inicioContable({ caso: 'posterior', fecha: POSTERIOR }));
    vieja = await documentos.registrar();
    anulada = await documentos.registrar();
    aMano = await documentos.registrar();
    carga.esperar(await reprocesar());

    expect(await estadoDelHecho(vieja)).toBe('anterior_al_inicio');
  });

  it('antes de mover nada, una compra se anula por error de captura y otra queda resuelta a mano', async () => {
    const anulacion = await e.propietario.post(`/api/libro-de-compras/documentos/${anulada}/anular`, {
      motivo: 'Error de captura',
      causa: 'error_de_captura',
    });
    carga.esperar(anulacion);
    carga.esperar(await reprocesar());
    await resolverAMano(aMano);

    expect(await estadoDelHecho(aMano)).toBe('sin_partida');
  });

  it('la empresa no alcanza el inicio «posterior»; al cambiar de caso se reabren los hechos', async () => {
    const rechazo = carga.esperar(await carga.fecharLaCarga(e, POSTERIOR), 422);
    expect(rechazo.error.codigo).toBe('fecha_de_inicio_con_contabilidad_empezada');

    carga.esperar(await inicioContable({ fecha: INICIO_DE_LA_EMPRESA }));

    expect(await estadoDelHecho(vieja)).toBe('pendiente');
    expect(await estadoDelHecho(aMano)).toBe('sin_partida');
  });

  it('con las fechas desfasadas, la compra se registra sin partida y el reproceso lo dice', async () => {
    carga.esperar(await carga.fecharLaCarga(e, NUEVO));

    const nueva = await documentos.registrar();

    expect(await partidasDe(nueva)).toEqual([]);
    expect(carga.esperar(await reprocesar(), 400).error.codigo).toBe('inicio_invalido');
  });

  it('al concordar, cada compra lleva una sola partida con la fecha de inicio vigente', async () => {
    carga.esperar(await inicioContable({ fecha: NUEVO }));
    carga.esperar(await carga.cerrar(e));
    carga.esperar(await reprocesar());
    carga.esperar(await reprocesar());

    expect(await partidasDe(vieja)).toEqual([{ fecha: NUEVO }]);
    expect(await partidasDe(anulada)).toEqual([]);
    expect(await partidasDe(aMano)).toEqual([]);
  });

  it('Proveedores del mayor es lo que dice Cuentas por pagar, menos lo que el contador asentó a mano', async () => {
    const cuadratura = carga.esperar(await e.propietario.get(`/api/contabilidad/reportes/cuadraturas?corte=${HOY}`));
    const delMayor = await saldoDeLaCuenta(e.cuentas.proveedores);

    expect(
      cuadratura.diferencias.find((d: { cuentaId: string }) => d.cuentaId === e.cuentas.proveedores),
    ).toMatchObject({
      auxiliares: ((delMayor - 112_000) / 100).toFixed(2),
    });
  });
});

describe('las partidas de una empresa no frenan el cambio de fecha de otra de la misma cuenta', () => {
  it('la hermana, sin contabilidad, cambia su fecha; la que tiene partidas no', async () => {
    const hermana = carga.esperar(await e.propietario.post('/api/empresas', { nombre: 'Hermana' }), 201);
    const otraFecha = { fechaDeInicio: haceDias(5) };

    carga.esperar(await e.propietario.put(`/api/empresas/${hermana.id}/carga-inicial`, otraFecha));
    carga.esperar(await carga.reabrir(e));
    carga.esperar(await carga.fecharLaCarga(e, haceDias(5)), 422);
  });
});

describe('quitar la apertura con un mes posterior cerrado', () => {
  it('con enero cerrado no se reabre la carga y nada cambia', async () => {
    const otra = await carga.empresaConApertura(entorno, 'ctfimesescerrados');
    carga.esperar(await cerrarMes(otra.propietario, 1, { motivo: 'Prueba' }));

    const mensaje = await carga.rechazada(otra, 'meses_cerrados_desde_la_apertura', () => carga.reabrir(otra));

    expect(mensaje).toContain('enero de 2026 está cerrado');
  });
});
