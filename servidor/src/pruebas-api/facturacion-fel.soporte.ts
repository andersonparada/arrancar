import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import type { PedidoDeEmision } from '../modulos/core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { documentoDePrueba } from '../modulos/facturacion-fel/pruebas/documentos-de-prueba.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

export const CONEXIONES = '/api/facturacion-fel/conexiones';

export interface FincaDePractica extends CuentaDePrueba {
  usuarioId: string;
  conexionId: string;
  nit: string;
}

interface Pedido {
  usuario: string;
  nit: string;
  uso?: 'operacion' | 'pruebas';
  /** Los módulos de la cuenta además de Factura electrónica. */
  modulos?: string[];
}

export async function marcarDePractica(entorno: EntornoApi, cuenta: CuentaDePrueba): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  await entorno.soporte.put('/api/facturacion-fel/emisor/practica', { esDePractica: true });
}

/** La conexión al simulador ya activa; la empresa debe ser de práctica y tener su NIT. */
export async function conectarSimulador(cuenta: CuentaDePrueba, uso: Pedido['uso'] = 'operacion'): Promise<string> {
  const datos = { nombre: 'Simulada', certificador: 'simulador', uso };
  const creada = await cuenta.propietario.post(CONEXIONES, datos);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const conexionId: string = creada.cuerpo.id;
  await cuenta.propietario.post(`${CONEXIONES}/${conexionId}/probar`, {});
  expect((await cuenta.propietario.post(`${CONEXIONES}/${conexionId}/activar`, {})).estado).toBe(204);
  return conexionId;
}

/** Una empresa de práctica con su conexión al simulador ya activa. */
export async function fincaDePractica(
  entorno: EntornoApi,
  { usuario, nit, uso, modulos = [] }: Pedido,
): Promise<FincaDePractica> {
  const cuenta = await darDeAltaCuenta(entorno, { nombre: usuario, usuario, modulos: ['facturacion-fel', ...modulos] });
  await marcarDePractica(entorno, cuenta);
  await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}`, { nombre: `Finca ${usuario}`, nit });
  const conexionId = await conectarSimulador(cuenta, uso);
  const [fila] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [usuario]);
  await comoPropietario(
    `insert into libro_de_compras.datos_fiscales_de_empresa (empresa_id, tipo_de_persona, regimen_iva, regimen_isr)
     values ($1, 'juridica', 'general', 'utilidades')`,
    [cuenta.empresaId],
  );
  return { ...cuenta, usuarioId: fila!.id, conexionId, nit: nit.replace('-', '') };
}

export const operadorDeLaFinca = ({ usuarioId, empresaId, cuentaId }: FincaDePractica): Operador => ({
  usuarioId,
  empresaId,
  cuentaId,
  esSuperacceso: false,
});

/** Corre algo como lo haría el dueño del documento: en su unidad de trabajo. */
export const enLaFinca = <T>(finca: FincaDePractica, trabajo: () => Promise<T>) =>
  dependenciasCompartidas().unidadDeTrabajo.ejecutar(operadorDeLaFinca(finca), trabajo);

export function pedidoDeEmision(finca: FincaDePractica, cambios: Partial<PedidoDeEmision> = {}): PedidoDeEmision {
  const documento = documentoDePrueba();
  return {
    recurso: 'dueno-de-prueba.ventas',
    documentoId: randomUUID(),
    conexionId: finca.conexionId,
    documento: { ...documento, emisor: { ...documento.emisor, nit: finca.nit } },
    topeDeConsumidorFinalCentavos: 250_000,
    ...cambios,
  };
}

export const emitir = async (finca: FincaDePractica, pedido = pedidoDeEmision(finca)) => ({
  ...pedido,
  ...(await mediador.enviar(operadorDeLaFinca(finca), 'facturacion-fel.solicitar_emision', pedido)),
});

/** La sentencia que crea una solicitud a mano, con un documento dueño inventado. */
export function solicitudAMano(finca: FincaDePractica, cambios: Record<string, unknown> = {}) {
  const fila = {
    id: randomUUID(),
    empresa_id: finca.empresaId,
    cuenta_id: finca.cuentaId,
    conexion_id: finca.conexionId,
    operacion: 'emitir',
    clase: 'documento',
    recurso_dueno: 'dueno-de-prueba.ventas',
    documento_dueno_id: randomUUID(),
    tipo_dte: 'FACT',
    version_del_catalogo: '1',
    huella_del_documento: 'x',
    emitido_en: '2027-01-04T10:15:00-06:00',
    solicitada_por: finca.usuarioId,
    ...cambios,
  };
  const columnas = Object.keys(fila);
  const marcas = columnas.map((_, i) => `$${i + 1}`).join(', ');
  return {
    id: fila.id,
    sql: `insert into facturacion_fel.solicitudes (${columnas.join(', ')}) values (${marcas})`,
    parametros: Object.values(fila),
  };
}
