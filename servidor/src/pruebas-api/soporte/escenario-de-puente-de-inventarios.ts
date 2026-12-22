/**
 * Las preguntas y los pasos de las pruebas del puente de inventario con compras anteriores al inicio de la empresa:
 * factura y nota de crédito, cierre de la carga y recepción.
 */
import { expect } from 'vitest';
import '../../modulos/core/contratos/contabilidad.contratos.js';
import { dependenciasCompartidas } from '../../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../modulos/core/mediador/contexto.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EscenarioDeHechosDeInventarios } from './escenario-de-hechos-de-inventarios.js';
import { operadorDeLaCuenta } from './ordenes-de-bancos.js';
import { lineaDeInventario, registrarDocumento, type EscenarioDeRecepciones } from './escenario-de-recepciones.js';

/** Emitida antes del inicio de la empresa (1 de enero de 2026): su fecha de efecto es ese día. */
export const ANTES_DEL_INICIO = '2025-12-20';

/** Registradas en su momento: recibidas un año después, su IVA ya no daría crédito y sería costo. */
const EN_SU_FECHA = { fechaEmision: ANTES_DEL_INICIO, fechaRecepcion: ANTES_DEL_INICIO };

/** Una factura de Q1,000.00 más IVA anterior al inicio y, si se pide, su nota de crédito de Q200.00 en el puente. */
export async function comprarAntesDelInicio(e: EscenarioDeRecepciones, { conNota = false } = {}) {
  const factura = await registrarDocumento(e, { ...EN_SU_FECHA, lineas: [lineaDeInventario(e)] });
  if (!conNota) return { lineaId: factura.lineaIds[0]!, lineaDeLaNota: null };
  const nota = await registrarDocumento(e, {
    ...{ tipo: 'nota_de_credito', serie: 'N', ...EN_SU_FECHA },
    ...{ documentoAfectadoId: factura.documentoId, lineas: [lineaDeInventario(e, '224.00')] },
  });
  return { lineaId: factura.lineaIds[0]!, lineaDeLaNota: nota.lineaIds[0]! };
}

export async function cerrarLaCarga(e: EscenarioDeRecepciones): Promise<void> {
  const cierre = await e.cuenta.propietario.post(`/api/empresas/${e.cuenta.empresaId}/carga-inicial/cerrar`, {
    motivo: 'Prueba del puente',
  });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

/** Lo que Inventarios contesta a la fecha, como lo pregunta la apertura o el cierre. */
export async function saldosDeInventarios(
  h: EscenarioDeHechosDeInventarios,
  { fecha, proposito }: { fecha: string; proposito: 'apertura' | 'cuadratura' },
) {
  const operador = await operadorDeLaCuenta(h.e.cuenta);
  const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha, proposito }),
  );
  return respuestas.find(({ modulo }) => modulo === 'inventarios')!.respuesta;
}

/** Las líneas de las partidas de apertura vigentes de Inventarios en la cuenta. */
export async function lineasDeAperturaEn(cuentaId: string): Promise<number> {
  const [fila] = await comoPropietario<{ total: string }>(
    `select count(*)::text as total from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.tipo = 'apertura' and p.estado = 'contabilizada'`,
    [cuentaId],
  );
  return Number(fila!.total);
}
